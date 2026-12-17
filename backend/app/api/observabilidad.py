"""Errores inesperados de la aplicación: ingesta, consulta y resolución."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import and_, case, exists, func, or_, select
from sqlalchemy.orm import Session

from app.auth.deps import SesionActual, requiere_permiso
from app.auth.sessions import get_session_by_token, sesion_inactiva
from app.config import get_settings
from app.db import session_dep
from app.models.observabilidad import ErrorApp
from app.models.usuarios import Rol, Usuario
from app.observabilidad.service import registrar_error

router = APIRouter(tags=["observabilidad"])

_HUELLA_RE = re.compile(r"^[0-9a-f]{64}$")
_LIMITE_MAXIMO = 100
_DIAS_ESTADISTICAS = 14


class ReporteErrorIn(BaseModel):
    mensaje: str = Field(min_length=1, max_length=500)
    tipo: str | None = Field(default=None, max_length=128)
    traza: str | None = Field(default=None, max_length=4000)
    ruta: str | None = Field(default=None, max_length=255, pattern=r"^/\S*$")
    metodo: str | None = Field(default=None, max_length=8)
    request_id: str | None = Field(default=None, max_length=64)
    severidad: Literal["error", "warning"] = "error"
    componente: str | None = Field(default=None, max_length=32)
    codigo_http: int | None = Field(default=None, ge=100, le=599)
    codigo_error: str | None = Field(default=None, max_length=128)
    version_app: str | None = Field(default=None, max_length=64)
    contexto: dict[str, Any] | None = None


class ErrorIngestaOut(BaseModel):
    huella: str


class ErrorGrupoOut(BaseModel):
    huella: str
    origen: str
    tipo: str | None
    mensaje: str
    ruta: str | None
    ocurrencias: int
    primera_en: datetime
    ultima_en: datetime
    resuelto: bool
    resuelto_en: datetime | None = None
    severidad: str
    componente: str | None = None
    codigo_http: int | None = None
    codigo_error: str | None = None


class ErrorListaOut(BaseModel):
    total: int
    items: list[ErrorGrupoOut]


class ErrorOcurrenciaOut(BaseModel):
    id: int
    ocurrido_en: datetime
    mensaje: str
    tipo: str | None
    ruta: str | None
    metodo: str | None
    request_id: str | None
    usuario_id: str | None
    usuario_nombre: str | None = None
    rol: str | None
    severidad: str
    componente: str | None = None
    codigo_http: int | None = None
    codigo_error: str | None = None
    resuelto: bool


class ErrorDetalleOut(ErrorGrupoOut):
    traza: str | None
    request_id: str | None
    metodo: str | None
    usuario_id: str | None
    usuario_nombre: str | None = None
    rol: str | None
    user_agent: str | None
    version_app: str | None = None
    contexto: dict[str, Any] | None = None
    ultimas_ocurrencias: list[ErrorOcurrenciaOut]


class DiaErrorOut(BaseModel):
    fecha: date
    total: int
    errores: int
    avisos: int


class ConteoErrorOut(BaseModel):
    etiqueta: str
    total: int


class ErrorEstadisticasOut(BaseModel):
    pendientes: int
    resueltos: int
    ocurrencias_24h: int
    ocurrencias_7d: int
    ocurrencias_totales: int
    por_dia: list[DiaErrorOut]
    top_rutas: list[ConteoErrorOut]
    top_tipos: list[ConteoErrorOut]


class ResolucionOut(BaseModel):
    huella: str
    resueltos: int


def _error(request: Request, codigo: int, clave: str, mensaje: str) -> JSONResponse:
    return JSONResponse(
        status_code=codigo,
        content={
            "error": {"code": clave, "message": mensaje},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _sesion_opcional(db: Session, request: Request) -> tuple[uuid.UUID, uuid.UUID, str] | None:
    """Asocia el error a la sesión si la cookie es válida; nunca falla por ausencia."""
    token = request.cookies.get(get_settings().session_cookie_name)
    if not token:
        return None
    sesion = get_session_by_token(db, token)
    if sesion is None or sesion_inactiva(sesion):
        return None
    usuario = db.query(Usuario).filter(Usuario.id == sesion.usuario_id).first()
    if usuario is None or not usuario.activo:
        return None
    rol = None
    if sesion.rol_activo_id is not None:
        rol = db.query(Rol).filter(Rol.id == sesion.rol_activo_id).first()
    return (usuario.id, usuario.institucion_id, rol.nombre if rol is not None else "")


def _alcance(actual: SesionActual) -> Any:
    """Errores de la institución del administrador y los anónimos globales."""
    institucion_id = actual.usuario.institucion_id
    return or_(ErrorApp.institucion_id == institucion_id, ErrorApp.institucion_id.is_(None))


def _agrupado(consulta: Any) -> Any:
    return consulta.group_by(ErrorApp.huella)


def _columnas_grupo() -> tuple[Any, ...]:
    return (
        ErrorApp.huella.label("huella"),
        func.count(ErrorApp.id).label("ocurrencias"),
        func.min(ErrorApp.ocurrido_en).label("primera_en"),
        func.max(ErrorApp.ocurrido_en).label("ultima_en"),
        func.max(ErrorApp.id).label("ultimo_id"),
        func.max(ErrorApp.resuelto_en).label("resuelto_en"),
    )


def _estado_resuelto() -> Any:
    return func.min(case((ErrorApp.resuelto_en.is_(None), 0), else_=1))


def _patron_like(texto: str) -> str:
    escapado = texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escapado}%"


def _condiciones_listado(
    actual: SesionActual,
    origen: Literal["frontend", "backend"] | None,
    severidad: Literal["error", "warning"] | None,
    componente: str | None,
    q: str | None,
    desde: datetime | None,
    hasta: datetime | None,
) -> list[Any]:
    condiciones: list[Any] = [_alcance(actual)]
    if origen is not None:
        condiciones.append(ErrorApp.origen == origen)
    if severidad is not None:
        condiciones.append(ErrorApp.severidad == severidad)
    if componente:
        condiciones.append(ErrorApp.componente == componente)
    if q and q.strip():
        patron = _patron_like(q.strip())
        condiciones.append(
            or_(
                ErrorApp.mensaje.ilike(patron, escape="\\"),
                ErrorApp.tipo.ilike(patron, escape="\\"),
                ErrorApp.ruta.ilike(patron, escape="\\"),
                ErrorApp.codigo_error.ilike(patron, escape="\\"),
                ErrorApp.componente.ilike(patron, escape="\\"),
            )
        )
    if desde is not None:
        condiciones.append(ErrorApp.ocurrido_en >= desde)
    if hasta is not None:
        condiciones.append(ErrorApp.ocurrido_en <= hasta)
    return condiciones


def _nombres_usuarios(db: Session, ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    if not ids:
        return {}
    filas = db.query(Usuario.id, Usuario.nombre).filter(Usuario.id.in_(ids)).all()
    return {fila[0]: fila[1] for fila in filas if fila[1]}


def _ocurrencia_out(fila: ErrorApp, nombres: dict[uuid.UUID, str]) -> ErrorOcurrenciaOut:
    return ErrorOcurrenciaOut(
        id=fila.id,
        ocurrido_en=fila.ocurrido_en,
        mensaje=fila.mensaje,
        tipo=fila.tipo,
        ruta=fila.ruta,
        metodo=fila.metodo,
        request_id=fila.request_id,
        usuario_id=str(fila.usuario_id) if fila.usuario_id else None,
        usuario_nombre=nombres.get(fila.usuario_id) if fila.usuario_id else None,
        rol=fila.rol,
        severidad=fila.severidad,
        componente=fila.componente,
        codigo_http=fila.codigo_http,
        codigo_error=fila.codigo_error,
        resuelto=fila.resuelto_en is not None,
    )


@router.post(
    "/observabilidad/errores",
    response_model=ErrorIngestaOut,
    status_code=status.HTTP_201_CREATED,
    operation_id="reportarError",
    summary="Reportar un error inesperado del frontend",
)
def reportar_error(
    request: Request,
    payload: ReporteErrorIn,
    db: Annotated[Session, Depends(session_dep)],
) -> ErrorIngestaOut:
    sesion = _sesion_opcional(db, request)
    usuario_id, institucion_id, rol = sesion if sesion is not None else (None, None, None)
    fila = registrar_error(
        db,
        origen="frontend",
        mensaje=payload.mensaje,
        tipo=payload.tipo,
        traza=payload.traza,
        ruta=payload.ruta,
        metodo=payload.metodo,
        request_id=payload.request_id or getattr(request.state, "request_id", None),
        usuario_id=usuario_id,
        institucion_id=institucion_id,
        rol=rol or None,
        user_agent=request.headers.get("user-agent"),
        severidad=payload.severidad,
        componente=payload.componente,
        codigo_http=payload.codigo_http,
        codigo_error=payload.codigo_error,
        version_app=payload.version_app,
        contexto=payload.contexto,
    )
    huella = fila.huella
    db.commit()
    return ErrorIngestaOut(huella=huella)


@router.get(
    "/observabilidad/errores",
    response_model=ErrorListaOut,
    operation_id="listarErroresApp",
    summary="Listar errores agrupados por huella",
)
def listar_errores(
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    origen: Literal["frontend", "backend"] | None = None,
    resuelto: bool | None = None,
    severidad: Literal["error", "warning"] | None = None,
    componente: Annotated[str | None, Query(max_length=32)] = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
    desde: datetime | None = None,
    hasta: datetime | None = None,
    limite: Annotated[int, Query(ge=1, le=_LIMITE_MAXIMO)] = 25,
    desplazamiento: Annotated[int, Query(ge=0)] = 0,
) -> ErrorListaOut:
    condiciones = _condiciones_listado(actual, origen, severidad, componente, q, desde, hasta)
    estado = _estado_resuelto()
    consulta = _agrupado(
        db.query(
            *_columnas_grupo(),
            estado.label("resuelto"),
        ).filter(*condiciones)
    )
    if resuelto is not None:
        consulta = consulta.having(estado == (1 if resuelto else 0))
    total = int(db.scalar(select(func.count()).select_from(consulta.subquery())) or 0)
    filas = (
        consulta.order_by(func.max(ErrorApp.ocurrido_en).desc(), ErrorApp.huella.asc())
        .offset(desplazamiento)
        .limit(limite)
        .all()
    )
    ids = [fila.ultimo_id for fila in filas]
    recientes = (
        {fila.huella: fila for fila in db.query(ErrorApp).filter(ErrorApp.id.in_(ids)).all()}
        if ids
        else {}
    )
    items = []
    for fila in filas:
        ultima = recientes.get(fila.huella)
        if ultima is None:
            continue
        items.append(
            ErrorGrupoOut(
                huella=fila.huella,
                origen=ultima.origen,
                tipo=ultima.tipo,
                mensaje=ultima.mensaje,
                ruta=ultima.ruta,
                ocurrencias=int(fila.ocurrencias),
                primera_en=fila.primera_en,
                ultima_en=fila.ultima_en,
                resuelto=bool(fila.resuelto),
                resuelto_en=fila.resuelto_en if bool(fila.resuelto) else None,
                severidad=ultima.severidad,
                componente=ultima.componente,
                codigo_http=ultima.codigo_http,
                codigo_error=ultima.codigo_error,
            )
        )
    return ErrorListaOut(total=total, items=items)


@router.get(
    "/observabilidad/errores/estadisticas",
    response_model=ErrorEstadisticasOut,
    operation_id="obtenerEstadisticasErroresApp",
    summary="Resumen operativo de errores",
)
def obtener_estadisticas(
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
) -> ErrorEstadisticasOut:
    alcance = _alcance(actual)
    estado = _estado_resuelto()

    def _grupos(es_resuelto: bool) -> int:
        subconsulta = (
            db.query(ErrorApp.huella)
            .filter(alcance)
            .group_by(ErrorApp.huella)
            .having(estado == (1 if es_resuelto else 0))
            .subquery()
        )
        return int(db.scalar(select(func.count()).select_from(subconsulta)) or 0)

    ahora = datetime.now(UTC)
    corte_24h = ahora - timedelta(hours=24)
    corte_7d = ahora - timedelta(days=7)
    inicio_dia = (ahora - timedelta(days=_DIAS_ESTADISTICAS - 1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )

    total_24h = int(
        db.scalar(select(func.count(ErrorApp.id)).where(alcance, ErrorApp.ocurrido_en >= corte_24h))
        or 0
    )
    total_7d = int(
        db.scalar(select(func.count(ErrorApp.id)).where(alcance, ErrorApp.ocurrido_en >= corte_7d))
        or 0
    )
    total = int(db.scalar(select(func.count(ErrorApp.id)).where(alcance)) or 0)

    dia = func.date_trunc("day", ErrorApp.ocurrido_en).label("dia")
    por_dia_filas = (
        db.query(
            dia,
            func.count(ErrorApp.id),
            func.sum(case((ErrorApp.severidad == "error", 1), else_=0)),
            func.sum(case((ErrorApp.severidad == "warning", 1), else_=0)),
        )
        .filter(alcance, ErrorApp.ocurrido_en >= inicio_dia)
        .group_by(dia)
        .all()
    )
    conteos = {fila[0].date(): fila for fila in por_dia_filas}
    por_dia = []
    for indice in range(_DIAS_ESTADISTICAS):
        fecha = (inicio_dia + timedelta(days=indice)).date()
        fila = conteos.get(fecha)
        por_dia.append(
            DiaErrorOut(
                fecha=fecha,
                total=int(fila[1]) if fila is not None else 0,
                errores=int(fila[2] or 0) if fila is not None else 0,
                avisos=int(fila[3] or 0) if fila is not None else 0,
            )
        )

    rutas = (
        db.query(ErrorApp.ruta, func.count(ErrorApp.id).label("total"))
        .filter(alcance, ErrorApp.ocurrido_en >= corte_7d, ErrorApp.ruta.is_not(None))
        .group_by(ErrorApp.ruta)
        .order_by(func.count(ErrorApp.id).desc())
        .limit(5)
        .all()
    )
    tipos = (
        db.query(ErrorApp.tipo, func.count(ErrorApp.id).label("total"))
        .filter(alcance, ErrorApp.ocurrido_en >= corte_7d, ErrorApp.tipo.is_not(None))
        .group_by(ErrorApp.tipo)
        .order_by(func.count(ErrorApp.id).desc())
        .limit(5)
        .all()
    )
    return ErrorEstadisticasOut(
        pendientes=_grupos(False),
        resueltos=_grupos(True),
        ocurrencias_24h=total_24h,
        ocurrencias_7d=total_7d,
        ocurrencias_totales=total,
        por_dia=por_dia,
        top_rutas=[
            ConteoErrorOut(etiqueta=str(fila[0]), total=int(fila[1]))
            for fila in rutas
            if fila[0] is not None
        ],
        top_tipos=[
            ConteoErrorOut(etiqueta=str(fila[0]), total=int(fila[1]))
            for fila in tipos
            if fila[0] is not None
        ],
    )


@router.get(
    "/observabilidad/errores/{huella}",
    response_model=ErrorDetalleOut,
    operation_id="obtenerErrorApp",
    summary="Detalle de un error agrupado",
)
def obtener_error(
    request: Request,
    huella: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
) -> ErrorDetalleOut | JSONResponse:
    if not _HUELLA_RE.match(huella):
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "Error no encontrado")
    filtro = and_(_alcance(actual), ErrorApp.huella == huella)
    filas = (
        db.query(ErrorApp)
        .filter(filtro)
        .order_by(ErrorApp.ocurrido_en.desc(), ErrorApp.id.desc())
        .limit(20)
        .all()
    )
    if not filas:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "Error no encontrado")
    agregado = (
        db.query(
            func.count(ErrorApp.id),
            func.min(ErrorApp.ocurrido_en),
            func.max(ErrorApp.ocurrido_en),
            func.max(ErrorApp.resuelto_en),
            _estado_resuelto(),
        )
        .filter(filtro)
        .one()
    )
    ultima = filas[0]
    nombres = _nombres_usuarios(
        db, {fila.usuario_id for fila in filas if fila.usuario_id is not None}
    )
    return ErrorDetalleOut(
        huella=huella,
        origen=ultima.origen,
        tipo=ultima.tipo,
        mensaje=ultima.mensaje,
        ruta=ultima.ruta,
        ocurrencias=int(agregado[0]),
        primera_en=agregado[1],
        ultima_en=agregado[2],
        resuelto=bool(agregado[4]),
        resuelto_en=agregado[3] if bool(agregado[4]) else None,
        severidad=ultima.severidad,
        componente=ultima.componente,
        codigo_http=ultima.codigo_http,
        codigo_error=ultima.codigo_error,
        traza=ultima.traza,
        request_id=ultima.request_id,
        metodo=ultima.metodo,
        usuario_id=str(ultima.usuario_id) if ultima.usuario_id else None,
        usuario_nombre=nombres.get(ultima.usuario_id) if ultima.usuario_id else None,
        rol=ultima.rol,
        user_agent=ultima.user_agent,
        version_app=ultima.version_app,
        contexto=ultima.contexto,
        ultimas_ocurrencias=[_ocurrencia_out(fila, nombres) for fila in filas],
    )


@router.post(
    "/observabilidad/errores/{huella}/resolver",
    response_model=ResolucionOut,
    operation_id="resolverErrorApp",
    summary="Marcar como resueltas las ocurrencias pendientes de un error",
)
def resolver_error(
    request: Request,
    huella: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
) -> ResolucionOut | JSONResponse:
    if not _HUELLA_RE.match(huella):
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "Error no encontrado")
    alcance = _alcance(actual)
    filtro = and_(alcance, ErrorApp.huella == huella)
    existe = db.scalar(select(exists().where(filtro)))
    if not existe:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "Error no encontrado")
    ahora = db.scalar(select(func.now()))
    actualizados = (
        db.query(ErrorApp)
        .filter(filtro, ErrorApp.resuelto_en.is_(None))
        .update(
            {"resuelto_en": ahora, "resuelto_por": actual.usuario.id},
            synchronize_session=False,
        )
    )
    db.commit()
    return ResolucionOut(huella=huella, resueltos=int(actualizados or 0))
