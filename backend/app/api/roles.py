"""Rutas de administración de roles y de la matriz de permisos (HU-011).

La matriz es visible y editable por el rol administrador, sin incluir al propio
rol administrador (permisos fijos); cada cambio queda en la bitácora como
``ADMIN.PERMISSION_CHANGE``.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import _ip
from app.audit.service import _MAX_AGENTE, AuditService
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.models.usuarios import Permiso, Rol, RolPermiso
from app.security.permisos import PERMISOS_ASIGNABLES_POR_ROL

router = APIRouter(tags=["roles"])


class PermisoOut(BaseModel):
    codigo: str
    descripcion: str | None = None


class RolMatrizOut(BaseModel):
    id: str
    nombre: str
    descripcion: str | None = None
    permisos: list[str]
    asignables: list[str]


class MatrizOut(BaseModel):
    roles: list[RolMatrizOut]
    permisos: list[PermisoOut]


class MatrizPermisosRequest(BaseModel):
    """Estado deseado y estado del que partió el cliente, por id de rol."""

    estado: dict[str, list[str]]
    esperado: dict[str, list[str]]


def _error(request: Request, code: str, message: str, status_code: int) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {"code": code, "message": message},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _rol_matriz(db: Session, rol: Rol) -> RolMatrizOut:
    codigos = (
        db.query(Permiso.codigo)
        .join(RolPermiso, RolPermiso.permiso_id == Permiso.id)
        .filter(RolPermiso.rol_id == rol.id)
        .order_by(Permiso.codigo.asc())
        .all()
    )
    return RolMatrizOut(
        id=str(rol.id),
        nombre=rol.nombre,
        descripcion=rol.descripcion,
        permisos=[codigo for (codigo,) in codigos],
        asignables=list(PERMISOS_ASIGNABLES_POR_ROL.get(rol.nombre, ())),
    )


def _codigos(valores: list[str]) -> set[str]:
    """Códigos de permiso sin vacíos ni repetidos."""
    return {codigo.strip() for codigo in valores if codigo.strip()}


def _matriz(db: Session) -> MatrizOut:
    """Matriz completa: los roles editables y el catálogo de permisos."""
    roles = db.query(Rol).filter(Rol.nombre != "admin").order_by(Rol.nombre.asc()).all()
    permisos = db.query(Permiso).order_by(Permiso.codigo.asc()).all()
    return MatrizOut(
        roles=[_rol_matriz(db, rol) for rol in roles],
        permisos=[
            PermisoOut(codigo=permiso.codigo, descripcion=permiso.descripcion)
            for permiso in permisos
        ],
    )


def _registrar_cambio(
    db: Session,
    request: Request,
    actual: SesionActual,
    objetivo: Rol,
    total: int,
    antes: set[str],
    despues: set[str],
) -> None:
    """Añade el evento sin confirmar: la transacción la cierra la ruta."""
    agente = request.headers.get("user-agent")
    agregados = sorted(despues - antes)
    retirados = sorted(antes - despues)
    detalles: dict[str, str | int] = {"resource_count": total}
    if agregados:
        detalles["added_codes"] = "+".join(agregados)
    if retirados:
        detalles["removed_codes"] = "+".join(retirados)
    AuditService(db).record(
        AuditAction.PERMISSION_CHANGE,
        AuditModule.ADMIN,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo is not None else None,
        tipo_objeto=AuditObjectType.ROLE,
        objeto_id=objetivo.id,
        ip=_ip(request),
        agente_usuario=agente[:_MAX_AGENTE] if agente else None,
        detalles=detalles,
    )


@router.get("/roles", response_model=None)
def matriz_roles(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("rol.gestionar"))],
) -> MatrizOut | JSONResponse:
    return _matriz(db)


@router.put("/roles/permisos", response_model=None)
def put_matriz_permisos(
    request: Request,
    body: MatrizPermisosRequest,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("rol.gestionar"))],
) -> MatrizOut | JSONResponse:
    if not body.estado:
        return _error(
            request,
            "unprocessable_entity",
            "La matriz no puede estar vacía",
            status.HTTP_422_UNPROCESSABLE_ENTITY,
        )
    if set(body.estado) != set(body.esperado):
        return _error(
            request,
            "unprocessable_entity",
            "El estado esperado debe cubrir los mismos roles que el estado a guardar",
            status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    roles: list[tuple[str, Rol]] = []
    for clave in body.estado:
        try:
            rol_id = UUID(clave)
        except ValueError:
            return _error(
                request,
                "unprocessable_entity",
                "Rol no encontrado",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        rol = db.query(Rol).filter(Rol.id == rol_id).first()
        if rol is None:
            return _error(
                request,
                "unprocessable_entity",
                "Rol no encontrado",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        if rol.nombre == "admin":
            return _error(
                request,
                "unprocessable_entity",
                "Los permisos del rol administrador son fijos",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        roles.append((clave, rol))

    # Control de concurrencia: el estado del que partió el cliente debe seguir vigente.
    antes_por_rol: dict[UUID, set[str]] = {}
    for clave, rol in roles:
        actuales = {
            codigo
            for (codigo,) in db.query(Permiso.codigo)
            .join(RolPermiso, RolPermiso.permiso_id == Permiso.id)
            .filter(RolPermiso.rol_id == rol.id)
            .all()
        }
        antes_por_rol[rol.id] = actuales
        if actuales != _codigos(body.esperado[clave]):
            return _error(
                request,
                "conflict",
                "La matriz cambió mientras editabas; recarga para ver el estado actual.",
                status.HTTP_409_CONFLICT,
            )

    permisos_por_rol: list[tuple[Rol, list[Permiso]]] = []
    for clave, rol in roles:
        codigos = _codigos(body.estado[clave])
        permisos = (
            db.query(Permiso)
            .filter(Permiso.codigo.in_(codigos))
            .order_by(Permiso.codigo.asc())
            .all()
            if codigos
            else []
        )
        if len(permisos) != len(codigos):
            return _error(
                request,
                "unprocessable_entity",
                "Permiso desconocido",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        fuera_dominio = sorted(set(codigos) - set(PERMISOS_ASIGNABLES_POR_ROL.get(rol.nombre, ())))
        if fuera_dominio:
            return _error(
                request,
                "unprocessable_entity",
                f"Permiso no aplicable al rol: {', '.join(fuera_dominio)}",
                status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        permisos_por_rol.append((rol, permisos))

    for rol, _ in permisos_por_rol:
        db.query(RolPermiso).filter(RolPermiso.rol_id == rol.id).delete()
    for rol, permisos in permisos_por_rol:
        for permiso in permisos:
            db.add(RolPermiso(rol_id=rol.id, permiso_id=permiso.id))
        _registrar_cambio(db, request, actual, rol, len(permisos), antes_por_rol[rol.id], codigos)
    db.commit()

    return _matriz(db)
