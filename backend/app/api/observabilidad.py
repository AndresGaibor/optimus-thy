"""Errores inesperados de la aplicación: ingesta, consulta y resolución."""

from __future__ import annotations

import re
import uuid
from datetime import datetime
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


class ReporteErrorIn(BaseModel):
    mensaje: str = Field(min_length=1, max_length=500)
    tipo: str | None = Field(default=None, max_length=128)
    traza: str | None = Field(default=None, max_length=4000)
    ruta: str | None = Field(default=None, max_length=255, pattern=r"^/\S*$")
    metodo: str | None = Field(default=None, max_length=8)
    request_id: str | None = Field(default=None, max_length=64)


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
    rol: str | None
    resuelto: bool


class ErrorDetalleOut(ErrorGrupoOut):
    traza: str | None
    request_id: str | None
    metodo: str | None
    usuario_id: str | None
    rol: str | None
    user_agent: str | None
    ultimas_ocurrencias: list[ErrorOcurrenciaOut]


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
    limite: Annotated[int, Query(ge=1, le=_LIMITE_MAXIMO)] = 25,
    desplazamiento: Annotated[int, Query(ge=0)] = 0,
) -> ErrorListaOut:
    condiciones = [_alcance(actual)]
    if origen is not None:
        condiciones.append(ErrorApp.origen == origen)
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
            )
        )
    return ErrorListaOut(total=total, items=items)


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
        traza=ultima.traza,
        request_id=ultima.request_id,
        metodo=ultima.metodo,
        usuario_id=str(ultima.usuario_id) if ultima.usuario_id else None,
        rol=ultima.rol,
        user_agent=ultima.user_agent,
        ultimas_ocurrencias=[
            ErrorOcurrenciaOut(
                id=fila.id,
                ocurrido_en=fila.ocurrido_en,
                mensaje=fila.mensaje,
                tipo=fila.tipo,
                ruta=fila.ruta,
                metodo=fila.metodo,
                request_id=fila.request_id,
                usuario_id=str(fila.usuario_id) if fila.usuario_id else None,
                rol=fila.rol,
                resuelto=fila.resuelto_en is not None,
            )
            for fila in filas
        ],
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
