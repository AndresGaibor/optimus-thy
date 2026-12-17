"""Rutas de administración de usuarios."""

from __future__ import annotations

import contextlib
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, text
from sqlalchemy.orm import Session, joinedload

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.ia.cliente import get_cliente_ia
from app.models.auditoria import Auditoria
from app.models.fichas import Caso
from app.models.imagenes import Imagen, Inferencia
from app.models.instituciones import Institucion
from app.models.pacientes import Paciente
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.security.passwords import generar_password_temporal, hash_password
from app.storage.s3 import get_storage
from app.tiempo import ZONA_HORARIA_INSTITUCIONAL, ZONA_INSTITUCIONAL, inicio_dia_utc

router = APIRouter(tags=["usuarios"])

_NOMBRES_MODELOS_IA = ("detector", "segmentador", "clasificador")


def _detalle_salud_ia(salud: dict[str, object]) -> str | None:
    """Explica en términos del dominio por qué el servicio de IA está degradado."""
    if salud.get("status") != "degradado":
        return None
    modelos = salud.get("modelos")
    motivos: list[str] = []
    if isinstance(modelos, dict):
        for nombre in _NOMBRES_MODELOS_IA:
            info = modelos.get(nombre)
            if not isinstance(info, dict) or info.get("cargado"):
                continue
            archivo = info.get("archivo")
            etiqueta = f"{nombre} ({archivo})" if isinstance(archivo, str) and archivo else nombre
            detalle = str(info.get("detalle") or "")
            if "librería" in detalle:
                causa = "falta una librería"
            elif "archivo de pesos" in detalle:
                causa = "falta el archivo de pesos"
            else:
                causa = "no se pudo cargar"
            motivos.append(f"{etiqueta}: {causa}")
    if motivos:
        return "No se puede inferir: " + "; ".join(motivos) + "."
    faltantes = salud.get("faltantes")
    if isinstance(faltantes, list) and faltantes:
        return "No se puede inferir: faltan " + ", ".join(str(x) for x in faltantes) + "."
    return "El servicio de IA está degradado y no puede inferir."


class InstitucionOut(BaseModel):
    id: str
    nombre: str
    codigo: str
    activa: bool
    usuarios_activos: int


class InstitucionUsuarioOut(BaseModel):
    id: str
    nombre: str


class UsuarioItemOut(BaseModel):
    id: str
    correo: str
    nombre: str | None = None
    activo: bool
    institucion: InstitucionUsuarioOut
    roles: list[str]


class UsuariosListOut(BaseModel):
    total: int
    items: list[UsuarioItemOut]


class CrearUsuarioRequest(BaseModel):
    correo: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=255)
    nombre: str | None = Field(default=None, max_length=255)
    institucion_id: str
    roles: list[str]


class PatchUsuarioRequest(BaseModel):
    nombre: str | None = None
    activo: bool | None = None
    institucion_id: str | None = None


class RolesRequest(BaseModel):
    roles: list[str]


def _error(request: Request, code: str, message: str, status_code: int) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {"code": code, "message": message},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _usuario_to_item(usuario: Usuario, roles_list: list[str]) -> dict[str, Any]:
    return {
        "id": str(usuario.id),
        "correo": usuario.email,
        "nombre": usuario.nombre,
        "activo": bool(usuario.activo),
        "institucion": {
            "id": str(usuario.institucion.id) if usuario.institucion else "",
            "nombre": usuario.institucion.nombre if usuario.institucion else "",
        },
        "roles": roles_list,
    }


@router.get("/instituciones", response_model=None)
def listar_instituciones(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("usuario.gestionar"))],
    incluir_inactivas: bool = False,
) -> list[InstitucionOut] | JSONResponse:
    consulta = db.query(Institucion).order_by(Institucion.nombre.asc())
    if not incluir_inactivas:
        consulta = consulta.filter(Institucion.activa.is_(True))
    instituciones = consulta.all()
    conteo = dict(
        db.query(Usuario.institucion_id, func.count(Usuario.id))
        .filter(Usuario.activo.is_(True))
        .group_by(Usuario.institucion_id)
        .all()
    )
    return [
        InstitucionOut(
            id=str(institucion.id),
            nombre=institucion.nombre,
            codigo=institucion.codigo,
            activa=bool(institucion.activa),
            usuarios_activos=int(conteo.get(institucion.id, 0)),
        )
        for institucion in instituciones
    ]


@router.get("/usuarios", response_model=None)
def listar_usuarios(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("usuario.gestionar"))],
    institucion_id: str | None = None,
    activo: bool | None = None,
    q: str | None = None,
    limite: int = Query(default=25, ge=1),
    desplazamiento: int = Query(default=0, ge=0),
    orden: Literal["creado", "correo", "nombre", "estado"] = "creado",
    direccion: Literal["asc", "desc"] = "asc",
) -> UsuariosListOut | JSONResponse:
    if limite > 100:
        limite = 100

    query = db.query(Usuario).options(
        joinedload(Usuario.institucion),
        joinedload(Usuario.usuarios_roles).joinedload(UsuarioRol.rol),
    )

    if institucion_id is not None:
        with contextlib.suppress(Exception):
            query = query.filter(Usuario.institucion_id == UUID(institucion_id))

    if activo is not None:
        query = query.filter(Usuario.activo == activo)

    if q:
        q_lower = f"%{q.lower()}%"
        query = query.filter(
            or_(func.lower(Usuario.email).like(q_lower), func.lower(Usuario.nombre).like(q_lower))
        )

    total = query.count()

    columnas: dict[str, Any] = {
        "creado": Usuario.creado_en,
        "correo": func.lower(Usuario.email),
        "nombre": func.lower(func.coalesce(Usuario.nombre, "")),
        "estado": Usuario.activo,
    }
    columna = columnas[orden]
    criterio = columna.desc() if direccion == "desc" else columna.asc()

    usuarios = query.order_by(criterio, Usuario.id.asc()).offset(desplazamiento).limit(limite).all()

    items_model: list[UsuarioItemOut] = []
    for usuario in usuarios:
        roles_list = []
        for ur in usuario.usuarios_roles:
            if ur.rol is not None:
                roles_list.append(ur.rol.nombre)
        items_model.append(UsuarioItemOut(**_usuario_to_item(usuario, roles_list)))

    return UsuariosListOut(total=total, items=items_model)


@router.post("/usuarios", status_code=status.HTTP_201_CREATED, response_model=None)
def crear_usuario(
    request: Request,
    body: CrearUsuarioRequest,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("usuario.gestionar"))],
) -> dict[str, Any] | JSONResponse:
    # Verificar correo duplicado
    existe = db.query(Usuario).filter(Usuario.email == body.correo).first()
    if existe is not None:
        return _error(request, "conflict", "El correo ya está registrado", status.HTTP_409_CONFLICT)

    # Verificar institución
    try:
        inst_id = UUID(body.institucion_id)
    except Exception:
        return _error(request, "not_found", "Institución no encontrada", status.HTTP_404_NOT_FOUND)

    institucion = (
        db.query(Institucion)
        .filter(
            Institucion.id == inst_id,
            Institucion.activa.is_(True),
        )
        .first()
    )
    if institucion is None:
        return _error(request, "not_found", "Institución no encontrada", status.HTTP_404_NOT_FOUND)

    # Verificar roles
    if not body.roles or len(body.roles) == 0:
        return _error(
            request,
            "unprocessable_entity",
            "Debe asignar al menos un rol",
            status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    # Validar roles conocidos
    roles_objs = []
    for nombre_rol in body.roles:
        rol = db.query(Rol).filter(Rol.nombre == nombre_rol).first()
        if rol is None:
            return _error(
                request,
                "unprocessable_entity",
                "Rol desconocido",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        roles_objs.append(rol)

    # Crear usuario con contraseña temporal generada; se muestra una sola vez.
    password_temporal = generar_password_temporal()
    password_hash = hash_password(body.correo, password_temporal)
    usuario = Usuario(
        institucion_id=inst_id,
        email=body.correo,
        password_hash=password_hash,
        debe_cambiar_password=True,
        nombre=body.nombre,
        activo=True,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)

    # Asignar roles
    for rol in roles_objs:
        ur = UsuarioRol(usuario_id=usuario.id, rol_id=rol.id)
        db.add(ur)
    db.commit()
    registrar(
        db,
        request,
        AuditAction.USER_CREATE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.USER,
        objeto_id=usuario.id,
        detalles={
            "created_fields": "email+nombre+roles",
            "to_code": "+".join(sorted(body.roles)),
        },
    )

    # Recargar con relaciones
    usuario_ref = (
        db.query(Usuario)
        .options(
            joinedload(Usuario.institucion),
            joinedload(Usuario.usuarios_roles).joinedload(UsuarioRol.rol),
        )
        .filter(Usuario.id == usuario.id)
        .first()
    )
    if usuario_ref is None:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)
    usuario_loaded = usuario_ref

    roles_list = []
    for ur in usuario_loaded.usuarios_roles:
        if ur.rol is not None:
            roles_list.append(ur.rol.nombre)

    return {**_usuario_to_item(usuario_loaded, roles_list), "password_temporal": password_temporal}


@router.patch("/usuarios/{id}", response_model=None)
def patch_usuario(
    request: Request,
    id: str,
    body: PatchUsuarioRequest,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("usuario.gestionar"))],
) -> dict[str, Any] | JSONResponse:
    try:
        usuario_id = UUID(id)
    except Exception:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)

    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if usuario is None:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)

    # Un admin no puede desactivarse a sí mismo
    if body.activo is False and actual.usuario.id == usuario.id:
        return _error(
            request, "forbidden", "No puedes desactivarte a ti mismo", status.HTTP_403_FORBIDDEN
        )

    cambios: list[str] = []
    from_status: str | None = None
    to_status: str | None = None
    if body.nombre is not None and body.nombre != usuario.nombre:
        cambios.append("nombre")
        usuario.nombre = body.nombre
    if body.activo is not None and bool(body.activo) != usuario.activo:
        cambios.append("activo")
        from_status = "activo" if usuario.activo else "inactivo"
        to_status = "activo" if body.activo else "inactivo"
        usuario.activo = bool(body.activo)
    if body.institucion_id is not None:
        try:
            inst_id = UUID(body.institucion_id)
        except Exception:
            return _error(
                request, "not_found", "Institución no encontrada", status.HTTP_404_NOT_FOUND
            )
        institucion = (
            db.query(Institucion)
            .filter(
                Institucion.id == inst_id,
                Institucion.activa.is_(True),
            )
            .first()
        )
        if institucion is None:
            return _error(
                request, "not_found", "Institución no encontrada", status.HTTP_404_NOT_FOUND
            )
        if inst_id != usuario.institucion_id:
            es_admin_activo = (
                db.query(UsuarioRol)
                .join(Rol, Rol.id == UsuarioRol.rol_id)
                .filter(
                    UsuarioRol.usuario_id == usuario.id,
                    Rol.nombre == "admin",
                )
                .first()
                is not None
            )
            if usuario.activo and es_admin_activo:
                otros_admins = (
                    db.query(Usuario.id)
                    .join(UsuarioRol, UsuarioRol.usuario_id == Usuario.id)
                    .join(Rol, Rol.id == UsuarioRol.rol_id)
                    .filter(
                        Rol.nombre == "admin",
                        Usuario.activo.is_(True),
                        Usuario.id != usuario.id,
                        Usuario.institucion_id == usuario.institucion_id,
                    )
                    .count()
                )
                if otros_admins == 0:
                    return _error(
                        request,
                        "conflict",
                        "El sistema requiere al menos un administrador activo",
                        status.HTTP_409_CONFLICT,
                    )
            cambios.append("institucion_id")
            usuario.institucion_id = inst_id

    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    detalles: dict[str, str] = {}
    if cambios:
        detalles["changed_fields"] = "+".join(cambios)
    if from_status is not None and to_status is not None:
        detalles["from_status"] = from_status
        detalles["to_status"] = to_status
    registrar(
        db,
        request,
        AuditAction.USER_UPDATE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.USER,
        objeto_id=usuario.id,
        detalles=detalles or None,
    )

    usuario_ref = (
        db.query(Usuario)
        .options(
            joinedload(Usuario.institucion),
            joinedload(Usuario.usuarios_roles).joinedload(UsuarioRol.rol),
        )
        .filter(Usuario.id == usuario.id)
        .first()
    )
    if usuario_ref is None:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)
    usuario_loaded = usuario_ref

    roles_list = []
    for ur in usuario_loaded.usuarios_roles:
        if ur.rol is not None:
            roles_list.append(ur.rol.nombre)

    return _usuario_to_item(usuario_loaded, roles_list)


@router.put("/usuarios/{id}/roles", response_model=None)
def put_roles_usuario(
    request: Request,
    id: str,
    body: RolesRequest,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("usuario.gestionar"))],
) -> dict[str, Any] | JSONResponse:
    try:
        usuario_id = UUID(id)
    except Exception:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)

    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if usuario is None:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)

    if not body.roles or len(body.roles) == 0:
        return _error(
            request,
            "unprocessable_entity",
            "Debe asignar al menos un rol",
            status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    roles_objs = []
    for nombre_rol in body.roles:
        rol = db.query(Rol).filter(Rol.nombre == nombre_rol).first()
        if rol is None:
            return _error(
                request,
                "unprocessable_entity",
                "Rol desconocido",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        roles_objs.append(rol)

    tenia_admin = (
        db.query(UsuarioRol)
        .join(Rol, Rol.id == UsuarioRol.rol_id)
        .filter(UsuarioRol.usuario_id == usuario.id, Rol.nombre == "admin")
        .first()
        is not None
    )
    if usuario.activo and tenia_admin and "admin" not in body.roles:
        otros_admins = (
            db.query(Usuario.id)
            .join(UsuarioRol, UsuarioRol.usuario_id == Usuario.id)
            .join(Rol, Rol.id == UsuarioRol.rol_id)
            .filter(
                Rol.nombre == "admin",
                Usuario.activo.is_(True),
                Usuario.id != usuario.id,
                Usuario.institucion_id == usuario.institucion_id,
            )
            .count()
        )
        if otros_admins == 0:
            return _error(
                request,
                "conflict",
                "El sistema requiere al menos un administrador activo",
                status.HTTP_409_CONFLICT,
            )

    # Reemplazar matriz de roles
    roles_antes = sorted(
        nombre
        for (nombre,) in db.query(Rol.nombre)
        .join(UsuarioRol, UsuarioRol.rol_id == Rol.id)
        .filter(UsuarioRol.usuario_id == usuario.id)
        .all()
    )
    db.query(UsuarioRol).filter(UsuarioRol.usuario_id == usuario.id).delete()
    for rol in roles_objs:
        ur = UsuarioRol(usuario_id=usuario.id, rol_id=rol.id)
        db.add(ur)
    db.commit()
    detalles: dict[str, str | int] = {"resource_count": len(roles_objs)}
    if roles_antes:
        detalles["from_code"] = "+".join(roles_antes)
    detalles["to_code"] = "+".join(sorted(rol.nombre for rol in roles_objs))
    registrar(
        db,
        request,
        AuditAction.USER_ROLE_CHANGE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.USER,
        objeto_id=usuario.id,
        detalles=detalles,
    )

    usuario_ref = (
        db.query(Usuario)
        .options(
            joinedload(Usuario.institucion),
            joinedload(Usuario.usuarios_roles).joinedload(UsuarioRol.rol),
        )
        .filter(Usuario.id == usuario.id)
        .first()
    )
    if usuario_ref is None:
        return _error(request, "not_found", "Usuario no encontrado", status.HTTP_404_NOT_FOUND)
    usuario_loaded = usuario_ref

    roles_list = []
    for ur in usuario_loaded.usuarios_roles:
        if ur.rol is not None:
            roles_list.append(ur.rol.nombre)

    return _usuario_to_item(usuario_loaded, roles_list)


def _ahora_utc() -> datetime:
    """Reloj único de la petición; las pruebas lo congelan con monkeypatch."""
    return datetime.now(UTC)


def _iso_utc(valor: datetime) -> str:
    if valor.tzinfo is None:
        valor = valor.replace(tzinfo=UTC)
    return valor.astimezone(UTC).isoformat().replace("+00:00", "Z")


def _fecha_iso(valor: object) -> str:
    if isinstance(valor, datetime):
        return valor.date().isoformat()
    if isinstance(valor, date):
        return valor.isoformat()
    return str(valor)[:10]


def _rango_local(dias: int, as_of: datetime) -> tuple[date, date, datetime, datetime]:
    momento = as_of if as_of.tzinfo is not None else as_of.replace(tzinfo=UTC)
    momento = momento.astimezone(UTC)
    hoy = momento.astimezone(ZONA_INSTITUCIONAL).date()
    inicio = hoy - timedelta(days=dias - 1)
    return inicio, hoy, inicio_dia_utc(inicio), momento


def _agregar_actividad(
    db: Session,
    institucion_id: UUID | None,
    dias: int,
    as_of: datetime,
) -> dict[str, Any]:
    """Agrega actividad en una sola consulta y agrupa por fecha civil local."""
    inicio, hoy, desde_utc, momento = _rango_local(dias, as_of)
    dia_local = func.date(func.timezone(ZONA_HORARIA_INSTITUCIONAL, Auditoria.ocurrido_en))
    filas = (
        db.query(
            dia_local.label("dia"),
            Auditoria.accion.label("accion"),
            func.count(Auditoria.id).label("total"),
            func.max(Auditoria.ocurrido_en).label("ultima"),
        )
        .filter(
            Auditoria.institucion_id == institucion_id,
            Auditoria.ocurrido_en >= desde_utc,
            Auditoria.ocurrido_en <= momento,
        )
        .group_by(dia_local, Auditoria.accion)
        .all()
    )
    por_accion: dict[str, tuple[int, datetime | None]] = {}
    por_modulo: dict[str, int] = {}
    por_dia: dict[str, int] = {}
    total_eventos = 0
    ultima_global: datetime | None = None
    for dia, accion, total_fila, ultima in filas:
        cantidad = int(total_fila)
        total_eventos += cantidad
        clave_dia = _fecha_iso(dia)
        por_dia[clave_dia] = por_dia.get(clave_dia, 0) + cantidad
        modulo = str(accion).split(".", 1)[0] or "OTRO"
        por_modulo[modulo] = por_modulo.get(modulo, 0) + cantidad
        total_accion, ultima_accion = por_accion.get(str(accion), (0, None))
        if ultima is not None and (ultima_accion is None or ultima > ultima_accion):
            ultima_accion = ultima
        por_accion[str(accion)] = (total_accion + cantidad, ultima_accion)
        if ultima is not None and (ultima_global is None or ultima > ultima_global):
            ultima_global = ultima

    def clave_accion(item: tuple[str, tuple[int, datetime | None]]) -> tuple[int, float, str]:
        accion, (total, ultima) = item
        marca = ultima.astimezone(UTC).timestamp() if ultima is not None else 0.0
        return (-total, -marca, accion)

    acciones = sorted(por_accion.items(), key=clave_accion)
    actividad = [
        {
            "accion": accion,
            "total": total,
            "ultima": _iso_utc(ultima) if ultima is not None else None,
        }
        for accion, (total, ultima) in acciones[:10]
    ]
    actividad_modulo = [
        {"modulo": modulo, "total": total}
        for modulo, total in sorted(por_modulo.items(), key=lambda fila: (-fila[1], fila[0]))
    ]
    actividad_diaria = [
        {
            "fecha": (inicio + timedelta(days=indice)).isoformat(),
            "total": por_dia.get((inicio + timedelta(days=indice)).isoformat(), 0),
        }
        for indice in range(dias)
    ]
    return {
        "periodo": {
            "dias": dias,
            "zona_horaria": ZONA_HORARIA_INSTITUCIONAL,
            "desde": inicio.isoformat(),
            "hasta": hoy.isoformat(),
            "consultado_en": _iso_utc(momento),
            "ultimo_dia_en_curso": True,
        },
        "total_eventos": total_eventos,
        "total_tipos_evento": len(acciones),
        "ultima_actividad": _iso_utc(ultima_global)
        if total_eventos > 0 and ultima_global is not None
        else None,
        "actividad": actividad,
        "actividad_modulo": actividad_modulo,
        "actividad_diaria": actividad_diaria,
    }


@router.get("/administrador/tablero/actividad", response_model=None)
def actividad_tablero_administrador(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    dias: Annotated[int, Query(ge=1, le=90)] = 7,
) -> dict[str, Any]:
    """Solo actividad del período; no recalcula volumen ni comprueba salud."""
    as_of = _ahora_utc()
    datos = _agregar_actividad(db, actual.usuario.institucion_id, dias, as_of)
    registrar(
        db,
        request,
        AuditAction.RECORD_READ,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.SYSTEM,
        detalles={"resource_count": datos["total_eventos"]},
    )
    return datos


@router.get("/administrador/tablero", response_model=None)
def tablero_administrador(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    dias: Annotated[int, Query(ge=1, le=90)] = 7,
) -> dict[str, Any]:
    """Resumen operativo de datos, actividad y servicios de la institución."""
    institucion_id = actual.usuario.institucion_id
    volumen = {
        "pacientes": db.query(func.count(Paciente.id))
        .filter(Paciente.institucion_id == institucion_id)
        .scalar(),
        "casos": db.query(func.count(Caso.id))
        .filter(Caso.institucion_id == institucion_id)
        .scalar(),
        "imagenes": db.query(func.count(Imagen.id))
        .join(Caso, Imagen.caso_id == Caso.id)
        .filter(Caso.institucion_id == institucion_id)
        .scalar(),
        "inferencias": db.query(func.count(Inferencia.id))
        .join(Imagen, Inferencia.imagen_id == Imagen.id)
        .join(Caso, Imagen.caso_id == Caso.id)
        .filter(Caso.institucion_id == institucion_id)
        .scalar(),
        "usuarios": db.query(func.count(Usuario.id))
        .filter(Usuario.institucion_id == institucion_id)
        .scalar(),
    }
    as_of = _ahora_utc()
    datos_actividad = _agregar_actividad(db, institucion_id, dias, as_of)

    try:
        db.execute(text("SELECT 1"))
        estado_bd = "ok"
    except Exception:
        db.rollback()
        estado_bd = "caido"

    detalle_ia: str | None = None
    try:
        salud_ia = get_cliente_ia().health()
        # Contrato de IA: "ok" con los tres modelos cargados, "degradado" si falta alguno.
        estado_ia = {"ok": "ok", "degradado": "degradado"}.get(str(salud_ia.get("status")), "caido")
        detalle_ia = _detalle_salud_ia(salud_ia)
    except Exception:
        estado_ia = "caido"
        detalle_ia = "El servicio de IA no respondió a la comprobación de salud."

    try:
        get_storage().health()
        estado_almacenamiento = "ok"
    except Exception:
        estado_almacenamiento = "caido"
    servicios_comprobados_en = _iso_utc(_ahora_utc())

    registrar(
        db,
        request,
        AuditAction.RECORD_READ,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.SYSTEM,
        detalles={"resource_count": datos_actividad["total_eventos"]},
    )
    servicio_ia: dict[str, str] = {"nombre": "servicio_ia", "estado": estado_ia}
    if detalle_ia:
        servicio_ia["detalle"] = detalle_ia
    return {
        **datos_actividad,
        "volumen": volumen,
        "servicios": [
            {"nombre": "base_datos", "estado": estado_bd},
            servicio_ia,
            {"nombre": "almacenamiento", "estado": estado_almacenamiento},
        ],
        "servicios_comprobados_en": servicios_comprobados_en,
    }
