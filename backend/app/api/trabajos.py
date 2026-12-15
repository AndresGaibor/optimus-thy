"""API de trabajos en cola."""

from __future__ import annotations

from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.consentimientos import hay_consentimiento_vigente
from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.jobs.queue import encolar, reintentar
from app.models.fichas import Caso
from app.models.imagenes import Imagen
from app.models.trabajos import Trabajo
from app.security.limites import limitar_inferencia

router = APIRouter(tags=["trabajos"])


class CrearTrabajoRequest(BaseModel):
    tipo: Literal["inferencia"]
    payload: dict[str, Any]
    clave_idempotencia: str | None = Field(
        default=None,
        min_length=8,
        max_length=64,
        pattern=r"^[A-Za-z0-9._:-]+$",
    )


class TrabajoCreadoOut(BaseModel):
    id: UUID
    estado: Literal["en_cola", "en_proceso", "completado", "error"]
    inferencia_id: UUID | None


class TrabajoDetalleOut(TrabajoCreadoOut):
    tipo: Literal["inferencia"]
    intentos: int
    max_intentos: int
    resultado: dict[str, Any] | None
    error_detalle: str | None


def _no_encontrado(request: Request) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={
            "error": {"code": "not_found", "message": "Trabajo no encontrado"},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _sin_consentimiento(request: Request) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "error": {
                "code": "sin_consentimiento",
                "message": (
                    "El caso no tiene un consentimiento vigente de atención de salud. "
                    "Regístralo en «POST /casos/{caso_id}/consentimientos» y vuelve a "
                    "solicitar la inferencia."
                ),
            },
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _consentimiento_del_payload(db: Session, payload: dict[str, Any]) -> bool | None:
    """True con consentimiento vigente, False sin él y None si no hay imagen_id.

    Sin ``imagen_id`` el payload es inválido y lo rechaza el manejador; aquí solo
    se comprueba lo que se puede resolver.
    """
    valor = payload.get("imagen_id")
    if not isinstance(valor, str):
        return None
    try:
        imagen_id = UUID(valor)
    except ValueError:
        return None
    imagen = db.get(Imagen, imagen_id)
    if imagen is None:
        return None
    return hay_consentimiento_vigente(db, imagen.caso_id)


def _trabajo_por_clave(db: Session, clave: str, creado_por: UUID) -> Trabajo | None:
    """Trabajo ya creado con la misma clave idempotente del mismo usuario."""
    return (
        db.query(Trabajo)
        .filter(
            Trabajo.creado_por == creado_por,
            Trabajo.clave_idempotencia == clave,
        )
        .first()
    )


def _respuesta_trabajo(trabajo: Trabajo) -> dict[str, Any]:
    return {
        "id": str(trabajo.id),
        "estado": trabajo.estado,
        "inferencia_id": str(trabajo.inferencia_id) if trabajo.inferencia_id else None,
    }


def _trabajo_activo(db: Session, payload: dict[str, Any], creado_por: UUID) -> Trabajo | None:
    """Reutiliza el trabajo activo de la misma imagen y del mismo usuario."""
    valor = payload.get("imagen_id")
    if not isinstance(valor, str):
        return None
    return (
        db.query(Trabajo)
        .filter(
            Trabajo.tipo == "inferencia",
            Trabajo.estado.in_(("en_cola", "en_proceso")),
            Trabajo.creado_por == creado_por,
            Trabajo.payload["imagen_id"].as_string() == valor,
        )
        .order_by(Trabajo.creado_en)
        .first()
    )


def _imagen_ajena(db: Session, payload: dict[str, Any], institucion_id: UUID) -> bool:
    valor = payload.get("imagen_id")
    if not isinstance(valor, str):
        return False
    try:
        imagen_id = UUID(valor)
    except ValueError:
        return False
    imagen = db.get(Imagen, imagen_id)
    if imagen is None:
        return True
    return (
        db.query(Caso.id)
        .filter(
            Caso.id == imagen.caso_id,
            Caso.institucion_id == institucion_id,
        )
        .first()
        is None
    )


def _propio(db: Session, request: Request, id: str, actual: SesionActual) -> Trabajo | None:
    """Trabajo del propio usuario (o de cualquiera si el rol activo es admin).

    Un trabajo ajeno responde igual que uno inexistente.
    """
    try:
        trabajo_id = UUID(id)
    except ValueError:
        return None
    trabajo = db.query(Trabajo).filter(Trabajo.id == trabajo_id).first()
    if trabajo is None:
        return None
    es_admin = actual.rol_activo is not None and actual.rol_activo.nombre == "admin"
    if trabajo.creado_por != actual.usuario.id and not es_admin:
        return None
    return trabajo


def _vista(trabajo: Trabajo) -> dict[str, Any]:
    return {
        "id": str(trabajo.id),
        "inferencia_id": str(trabajo.inferencia_id) if trabajo.inferencia_id else None,
        "tipo": trabajo.tipo,
        "estado": trabajo.estado,
        "intentos": trabajo.intentos,
        "max_intentos": trabajo.max_intentos,
        "resultado": trabajo.resultado,
        "error_detalle": trabajo.error_detalle,
    }


def _imagen_id(payload: dict[str, Any]) -> UUID | None:
    """Identificador de la imagen del payload; ``None`` si no es un UUID válido."""
    valor = payload.get("imagen_id")
    if not isinstance(valor, str):
        return None
    try:
        return UUID(valor)
    except ValueError:
        return None


def _registrar_solicitud(
    db: Session, request: Request, actual: SesionActual, payload: dict[str, Any]
) -> None:
    """Registra la petición de inferencia sobre la imagen, sin datos clínicos."""
    imagen_id = _imagen_id(payload)
    if imagen_id is None:
        return
    registrar(
        db,
        request,
        AuditAction.INFERENCE_REQUEST,
        AuditModule.INFERENCE,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.IMAGE,
        objeto_id=imagen_id,
        detalles={"resource_count": 1},
    )


@router.post("/trabajos", status_code=status.HTTP_202_ACCEPTED, response_model=TrabajoCreadoOut)
def crear_trabajo(
    request: Request,
    body: CrearTrabajoRequest,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("inferencia.ejecutar"))],
) -> dict[str, Any] | JSONResponse:
    if body.tipo == "inferencia":
        limitar_inferencia(request, actual)
        if _imagen_ajena(db, body.payload, actual.usuario.institucion_id):
            return JSONResponse(
                status_code=status.HTTP_404_NOT_FOUND,
                content={
                    "error": {"code": "not_found", "message": "No encontrado"},
                    "request_id": getattr(request.state, "request_id", "-"),
                },
            )
        if _consentimiento_del_payload(db, body.payload) is False:
            return _sin_consentimiento(request)
        if body.clave_idempotencia:
            existente = _trabajo_por_clave(db, body.clave_idempotencia, actual.usuario.id)
            if existente is not None:
                _registrar_solicitud(db, request, actual, body.payload)
                return _respuesta_trabajo(existente)
        activo = _trabajo_activo(db, body.payload, actual.usuario.id)
        if activo is not None:
            _registrar_solicitud(db, request, actual, body.payload)
            return _respuesta_trabajo(activo)
    try:
        trabajo = encolar(
            db,
            body.tipo,
            body.payload,
            creado_por=actual.usuario.id,
            clave_idempotencia=body.clave_idempotencia,
        )
    except IntegrityError:
        db.rollback()
        if not body.clave_idempotencia:
            raise
        existente = _trabajo_por_clave(db, body.clave_idempotencia, actual.usuario.id)
        if existente is None:
            raise
        _registrar_solicitud(db, request, actual, body.payload)
        return _respuesta_trabajo(existente)
    _registrar_solicitud(db, request, actual, body.payload)
    return _respuesta_trabajo(trabajo)


@router.get("/trabajos/{id}", response_model=TrabajoDetalleOut)
def obtener_trabajo(
    request: Request,
    id: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("inferencia.leer"))],
) -> dict[str, Any] | JSONResponse:
    trabajo = _propio(db, request, id, actual)
    if trabajo is None:
        return _no_encontrado(request)
    return _vista(trabajo)


@router.post("/trabajos/{id}/reintentar", response_model=TrabajoDetalleOut)
def reintentar_trabajo(
    request: Request,
    id: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("inferencia.ejecutar"))],
) -> dict[str, Any] | JSONResponse:
    """Reintento manual (HT-010): solo un trabajo en ``error``."""
    trabajo = _propio(db, request, id, actual)
    if trabajo is None:
        return _no_encontrado(request)
    if trabajo.estado != "error":
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "error": {"code": "conflict", "message": "Solo se reintentan trabajos con error"},
                "request_id": getattr(request.state, "request_id", "-"),
            },
        )
    return _vista(reintentar(db, trabajo))
