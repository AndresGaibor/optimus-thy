"""Consulta y exportación de la bitácora de auditoría (HU-020, HU-022).

- Solo se ven los eventos de la institución de quien consulta.
- Filtros combinables por usuario, acción, fecha y recurso; respuesta paginada.
- La consulta en sí queda registrada como `AUDIT_READ`, como exige RF-AUD-10.
- La exportación CSV aplica los mismos filtros, omite la dirección IP y queda
  registrada como `EXPORT.EXPORT` con el número de filas, nunca con su contenido.
- La bitácora es de solo lectura: no hay endpoints de edición ni borrado.
"""

from __future__ import annotations

import csv
import io
import json
import uuid
from collections.abc import Mapping
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel
from sqlalchemy.orm import Query as QuerySQL
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.audit.service import hash_evento
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.models.auditoria import Auditoria, AuditoriaAncla
from app.models.consentimientos import Consentimiento
from app.models.cumplimiento import SolicitudDerecho
from app.models.datasets import Dataset
from app.models.documentos import Documento
from app.models.fichas import Caso, FichaClinica, FichaVersion
from app.models.imagenes import Imagen, Inferencia
from app.models.instituciones import Institucion
from app.models.pacientes import Paciente
from app.models.usuarios import Rol, Usuario

router = APIRouter(tags=["auditoria"])

_LIMITE_MAXIMO = 100
#: Tope documentado de la exportación: el resto de filas no se incluye.
_LIMITE_EXPORTACION = 5000
#: Mismas columnas del listado menos `direccion_ip`, que es dato personal.
_COLUMNAS_EXPORTACION = (
    "id",
    "ocurrido_en",
    "usuario_id",
    "accion",
    "entidad",
    "entidad_id",
    "detalles",
)
_RECURSOS = (
    "PATIENT",
    "CASE",
    "RECORD",
    "DOCUMENT",
    "IMAGE",
    "INFERENCE",
    "CONSENT",
    "USER",
    "ROLE",
    "INSTITUTION",
    "SYSTEM",
    "DATASET",
    "REPORT",
    "AUDIT",
    "AUTH",
    "RIGHTS_REQUEST",
)


class RecursoAuditoriaOut(BaseModel):
    id: str
    tipo: str
    etiqueta: str | None


class EventoAuditoriaOut(BaseModel):
    id: int
    ocurrido_en: datetime
    usuario_id: str | None
    accion: str
    entidad: str
    entidad_id: str | None
    entidad_etiqueta: str | None
    direccion_ip: str | None
    user_agent: str | None
    detalles: dict[str, Any] | None
    recursos: list[RecursoAuditoriaOut] | None = None


class CampoCambioOut(BaseModel):
    campo: str
    antes: str | None
    despues: str | None


class CambioFichaOut(BaseModel):
    version: int
    creado_en: datetime
    autor_id: str | None
    campos: list[CampoCambioOut]


class BitacoraOut(BaseModel):
    total: int
    items: list[EventoAuditoriaOut]


class IntegridadOut(BaseModel):
    valida: bool
    registros: int
    primer_fallo: int | None


def _error(request: Request, codigo: int, clave: str, mensaje: str) -> JSONResponse:
    return JSONResponse(
        status_code=codigo,
        content={
            "error": {"code": clave, "message": mensaje},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _uuid(valor: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(valor)
    except ValueError:
        return None


def _texto_snapshot(valor: Any) -> str | None:
    return None if valor is None else str(valor)


def _validar_filtros(
    request: Request,
    *,
    usuario: str | None,
    desde: date | None,
    hasta: date | None,
) -> tuple[uuid.UUID | None, JSONResponse | None]:
    """Valida los filtros comunes; devuelve el error 422 cuando no proceden."""
    if desde and hasta and desde > hasta:
        return None, _error(
            request,
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "validation_error",
            "La fecha inicial no puede ser posterior a la final.",
        )
    if not usuario:
        return None, None
    identificador = _uuid(usuario)
    if identificador is None:
        return None, _error(
            request,
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "validation_error",
            "El usuario no es un identificador válido.",
        )
    return identificador, None


def _consulta_filtrada(
    db: Session,
    institucion_id: uuid.UUID | None,
    *,
    usuario: uuid.UUID | None = None,
    accion: str | None = None,
    desde: date | None = None,
    hasta: date | None = None,
    recurso: str | None = None,
) -> QuerySQL[Auditoria]:
    """Consulta de la institución con los filtros combinables de la bitácora."""
    consulta = db.query(Auditoria).filter(Auditoria.institucion_id == institucion_id)
    if usuario is not None:
        consulta = consulta.filter(Auditoria.usuario_id == usuario)
    if accion:
        patron = accion.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        consulta = consulta.filter(Auditoria.accion.like(patron, escape="\\"))
    if desde:
        consulta = consulta.filter(
            Auditoria.ocurrido_en >= datetime.combine(desde, time.min, tzinfo=UTC)
        )
    if hasta:
        consulta = consulta.filter(
            Auditoria.ocurrido_en
            < datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=UTC)
        )
    if recurso:
        consulta = consulta.filter(Auditoria.entidad == recurso)
    return consulta


def _fila_csv(fila: Auditoria) -> list[str | int]:
    """Una fila de la exportación, con las columnas del listado sin la IP."""
    return [
        fila.id,
        fila.ocurrido_en.isoformat(),
        str(fila.usuario_id) if fila.usuario_id else "",
        fila.accion,
        fila.entidad,
        fila.entidad_id or "",
        json.dumps(fila.detalles, ensure_ascii=False, sort_keys=True) if fila.detalles else "",
    ]


def _ids_de(filas: list[Auditoria], entidad: str) -> dict[int, uuid.UUID]:
    """Identificador de recurso por evento, solo para los eventos de ese tipo."""
    salida: dict[int, uuid.UUID] = {}
    for fila in filas:
        if fila.entidad != entidad or not fila.entidad_id:
            continue
        identificador = _uuid(fila.entidad_id)
        if identificador is not None:
            salida[fila.id] = identificador
    return salida


def _completar(
    etiquetas: dict[int, str],
    eventos: dict[int, uuid.UUID],
    por_recurso: Mapping[uuid.UUID, str | None],
) -> None:
    for evento_id, recurso_id in eventos.items():
        nombre = por_recurso.get(recurso_id)
        if nombre:
            etiquetas[evento_id] = nombre


def _etiquetas_de_ids(
    db: Session, entidad: str, ids: list[uuid.UUID], institucion_id: uuid.UUID | None
) -> dict[uuid.UUID, str | None]:
    """Nombre legible de los recursos de un tipo, con el alcance de institución."""
    if not ids:
        return {}
    if entidad == "USER":
        consulta = db.query(Usuario.id, Usuario.email).filter(Usuario.id.in_(ids))
        if institucion_id is not None:
            consulta = consulta.filter(Usuario.institucion_id == institucion_id)
        return dict(consulta.all())
    if entidad == "ROLE":
        return dict(db.query(Rol.id, Rol.nombre).filter(Rol.id.in_(ids)).all())
    if entidad == "INSTITUTION":
        return dict(
            db.query(Institucion.id, Institucion.nombre).filter(Institucion.id.in_(ids)).all()
        )
    if entidad == "DATASET":
        consulta = db.query(Dataset.id, Dataset.nombre).filter(Dataset.id.in_(ids))
        if institucion_id is not None:
            consulta = consulta.filter(Dataset.institucion_id == institucion_id)
        return dict(consulta.all())
    if entidad == "PATIENT":
        consulta = db.query(Paciente.id, Paciente.seudonimo).filter(Paciente.id.in_(ids))
        if institucion_id is not None:
            consulta = consulta.filter(Paciente.institucion_id == institucion_id)
        return dict(consulta.all())
    if entidad == "CASE":
        consulta = db.query(Caso.id, Caso.codigo_caso).filter(Caso.id.in_(ids))
        if institucion_id is not None:
            consulta = consulta.filter(Caso.institucion_id == institucion_id)
        return dict(consulta.all())
    if entidad == "DOCUMENT":
        return dict(
            db.query(Documento.id, Documento.nombre_original).filter(Documento.id.in_(ids)).all()
        )
    if entidad == "RECORD":
        return dict(
            db.query(FichaClinica.id, Caso.codigo_caso)
            .join(Caso, Caso.id == FichaClinica.caso_id)
            .filter(FichaClinica.id.in_(ids))
            .all()
        )
    if entidad == "CONSENT":
        return dict(
            db.query(Consentimiento.id, Caso.codigo_caso)
            .join(Caso, Caso.id == Consentimiento.caso_id)
            .filter(Consentimiento.id.in_(ids))
            .all()
        )
    if entidad == "IMAGE":
        return dict(
            db.query(Imagen.id, Caso.codigo_caso)
            .join(Caso, Caso.id == Imagen.caso_id)
            .filter(Imagen.id.in_(ids))
            .all()
        )
    if entidad == "INFERENCE":
        return dict(
            db.query(Inferencia.id, Caso.codigo_caso)
            .join(Imagen, Imagen.id == Inferencia.imagen_id)
            .join(Caso, Caso.id == Imagen.caso_id)
            .filter(Inferencia.id.in_(ids))
            .all()
        )
    if entidad == "REPORT":
        etiquetas: dict[uuid.UUID, str | None] = dict(
            db.query(Caso.id, Caso.codigo_caso).filter(Caso.id.in_(ids)).all()
        )
        restantes = [identificador for identificador in ids if identificador not in etiquetas]
        if restantes:
            etiquetas.update(
                dict(
                    db.query(Inferencia.id, Caso.codigo_caso)
                    .join(Imagen, Imagen.id == Inferencia.imagen_id)
                    .join(Caso, Caso.id == Imagen.caso_id)
                    .filter(Inferencia.id.in_(restantes))
                    .all()
                )
            )
        return etiquetas
    if entidad == "RIGHTS_REQUEST":
        return {
            identificador: f"{tipo} · {referencia}"
            for identificador, tipo, referencia in db.query(
                SolicitudDerecho.id,
                SolicitudDerecho.tipo,
                SolicitudDerecho.referencia_titular,
            )
            .filter(SolicitudDerecho.id.in_(ids))
            .all()
        }
    return {}


def _etiquetas_recursos(
    db: Session, filas: list[Auditoria], institucion_id: uuid.UUID | None
) -> dict[int, str]:
    """Nombre legible del recurso de cada evento, resuelto al consultar la bitácora.

    No copia datos personales a ``auditoria``: solo los lee del recurso referenciado,
    con el mismo alcance de institución que el listado.
    """
    etiquetas: dict[int, str] = {}
    for entidad in _RECURSOS:
        eventos = _ids_de(filas, entidad)
        if eventos:
            _completar(
                etiquetas,
                eventos,
                _etiquetas_de_ids(db, entidad, list(eventos.values()), institucion_id),
            )
    return etiquetas


def _recursos_de_filas(
    db: Session, filas: list[Auditoria], institucion_id: uuid.UUID | None
) -> dict[int, list[RecursoAuditoriaOut]]:
    """Recursos concretos de un evento de listado, con su nombre legible."""
    por_evento: dict[int, tuple[str, list[uuid.UUID]]] = {}
    por_entidad: dict[str, set[uuid.UUID]] = {}
    for fila in filas:
        valor = (fila.detalles or {}).get("resource_ids")
        if not isinstance(valor, str) or not valor:
            continue
        ids = [ident for parte in valor.split("+") if (ident := _uuid(parte)) is not None]
        if not ids:
            continue
        por_evento[fila.id] = (fila.entidad, ids)
        por_entidad.setdefault(fila.entidad, set()).update(ids)
    etiquetas = {
        entidad: _etiquetas_de_ids(db, entidad, list(ids), institucion_id)
        for entidad, ids in por_entidad.items()
    }
    return {
        evento_id: [
            RecursoAuditoriaOut(
                id=str(identificador),
                tipo=entidad,
                etiqueta=etiquetas[entidad].get(identificador),
            )
            for identificador in ids
        ]
        for evento_id, (entidad, ids) in por_evento.items()
    }


@router.get("/auditoria", response_model=None)
def consultar_bitacora(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    usuario: Annotated[str | None, Query(max_length=36)] = None,
    accion: Annotated[str | None, Query(max_length=128)] = None,
    desde: Annotated[date | None, Query()] = None,
    hasta: Annotated[date | None, Query()] = None,
    recurso: Annotated[str | None, Query(pattern="^(" + "|".join(_RECURSOS) + ")$")] = None,
    limite: Annotated[int, Query(ge=1)] = 50,
    desplazamiento: Annotated[int, Query(ge=0)] = 0,
) -> BitacoraOut | JSONResponse:
    """Eventos de la institución, del más reciente al más antiguo."""
    usuario_id, error = _validar_filtros(request, usuario=usuario, desde=desde, hasta=hasta)
    if error is not None:
        return error
    consulta = _consulta_filtrada(
        db,
        actual.usuario.institucion_id,
        usuario=usuario_id,
        accion=accion,
        desde=desde,
        hasta=hasta,
        recurso=recurso,
    )

    total = consulta.count()
    filas = (
        consulta.order_by(Auditoria.ocurrido_en.desc(), Auditoria.id.desc())
        .offset(desplazamiento)
        .limit(min(limite, _LIMITE_MAXIMO))
        .all()
    )
    etiquetas = _etiquetas_recursos(db, filas, actual.usuario.institucion_id)
    recursos = _recursos_de_filas(db, filas, actual.usuario.institucion_id)
    items = [
        EventoAuditoriaOut(
            id=fila.id,
            ocurrido_en=fila.ocurrido_en,
            usuario_id=str(fila.usuario_id) if fila.usuario_id else None,
            accion=fila.accion,
            entidad=fila.entidad,
            entidad_id=fila.entidad_id,
            entidad_etiqueta=etiquetas.get(fila.id),
            direccion_ip=fila.direccion_ip,
            user_agent=fila.user_agent,
            detalles=fila.detalles,
            recursos=recursos.get(fila.id),
        )
        for fila in filas
    ]
    registrar(
        db,
        request,
        AuditAction.AUDIT_READ,
        AuditModule.AUDIT,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.AUDIT,
        detalles={"resource_count": len(items)},
    )
    return BitacoraOut(total=total, items=items)


@router.get("/auditoria/integridad", response_model=IntegridadOut)
def verificar_integridad(
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
) -> IntegridadOut:
    """Comprueba los hashes de los eventos frente al ancla persistida."""
    hash_anterior: str | None = None
    registros = 0
    ancla = db.get(AuditoriaAncla, 1)
    for evento in db.query(Auditoria).order_by(Auditoria.id.asc()).yield_per(500):
        registros += 1
        hash_actual = hash_evento(
            hash_anterior,
            evento.ocurrido_en,
            evento.usuario_id,
            evento.accion,
            evento.entidad,
            evento.entidad_id,
            evento.detalles,
        )
        if evento.hash_anterior != hash_anterior or evento.hash_actual != hash_actual:
            return IntegridadOut(valida=False, registros=registros, primer_fallo=evento.id)
        hash_anterior = evento.hash_actual
    if ancla is None or ancla.registros != registros or ancla.hash_actual != hash_anterior:
        return IntegridadOut(valida=False, registros=registros, primer_fallo=None)
    return IntegridadOut(valida=True, registros=registros, primer_fallo=None)


@router.get("/auditoria/{evento_id}/cambio", response_model=None)
def ver_cambio_ficha(
    evento_id: int,
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    _clinico: Annotated[SesionActual, Depends(requiere_permiso("ficha.leer"))],
) -> CambioFichaOut | JSONResponse:
    """Diff antes/después de una versión de ficha, solo para quien puede leerla.

    Los valores clínicos no se copian a ``auditoria``: se leen de la versión que el
    evento referencia. El rol administrador no tiene ``ficha.leer`` y recibe 403.
    """
    evento = (
        db.query(Auditoria)
        .filter(
            Auditoria.id == evento_id,
            Auditoria.institucion_id == actual.usuario.institucion_id,
        )
        .first()
    )
    if evento is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    referencia = (evento.detalles or {}).get("ficha_version_id")
    version_id = _uuid(referencia) if isinstance(referencia, str) else None
    caso_id = _uuid(evento.entidad_id) if evento.entidad_id else None
    if version_id is None or caso_id is None:
        return _error(
            request,
            status.HTTP_404_NOT_FOUND,
            "sin_cambio",
            "El evento no tiene un cambio de ficha asociado.",
        )
    version = (
        db.query(FichaVersion)
        .join(Caso, Caso.id == FichaVersion.caso_id)
        .filter(
            FichaVersion.id == version_id,
            FichaVersion.caso_id == caso_id,
            Caso.institucion_id == actual.usuario.institucion_id,
        )
        .first()
    )
    if version is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")

    antes = version.snapshot_anterior or {}
    despues = version.snapshot or {}
    campos = [
        CampoCambioOut(
            campo=campo,
            antes=_texto_snapshot(antes.get(campo)),
            despues=_texto_snapshot(despues.get(campo)),
        )
        for campo in sorted(set(antes) | set(despues))
        if antes.get(campo) != despues.get(campo)
    ]
    registrar(
        db,
        request,
        AuditAction.AUDIT_READ,
        AuditModule.AUDIT,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.AUDIT,
        objeto_id=version_id,
        detalles={"resource_count": 1},
    )
    return CambioFichaOut(
        version=version.version,
        creado_en=version.creado_en,
        autor_id=str(version.autor_id) if version.autor_id else None,
        campos=campos,
    )


@router.get("/auditoria/exportar", response_model=None)
def exportar_bitacora(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("auditoria.leer"))],
    usuario: Annotated[str | None, Query(max_length=36)] = None,
    accion: Annotated[str | None, Query(max_length=128)] = None,
    desde: Annotated[date | None, Query()] = None,
    hasta: Annotated[date | None, Query()] = None,
    recurso: Annotated[str | None, Query(pattern="^(" + "|".join(_RECURSOS) + ")$")] = None,
) -> Response | JSONResponse:
    """CSV de la bitácora filtrada, con un tope de 5000 filas.

    Aplica los mismos filtros que el listado, omite la dirección IP y registra
    un evento `EXPORT.EXPORT` con el número de filas, nunca con su contenido.
    """
    usuario_id, error = _validar_filtros(request, usuario=usuario, desde=desde, hasta=hasta)
    if error is not None:
        return error
    filas = (
        _consulta_filtrada(
            db,
            actual.usuario.institucion_id,
            usuario=usuario_id,
            accion=accion,
            desde=desde,
            hasta=hasta,
            recurso=recurso,
        )
        .order_by(Auditoria.ocurrido_en.desc(), Auditoria.id.desc())
        .limit(_LIMITE_EXPORTACION)
        .all()
    )

    salida = io.StringIO()
    # BOM: sin él Excel en español abre los acentos como mojibake.
    salida.write("\ufeff")
    escritor = csv.writer(salida)
    escritor.writerow(_COLUMNAS_EXPORTACION)
    escritor.writerows(_fila_csv(fila) for fila in filas)

    registrar(
        db,
        request,
        AuditAction.EXPORT,
        AuditModule.EXPORT,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.AUDIT,
        detalles={"resource_count": len(filas)},
    )
    nombre = f"bitacora-{datetime.now(UTC):%Y%m%d-%H%M%S}.csv"
    return Response(
        content=salida.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )
