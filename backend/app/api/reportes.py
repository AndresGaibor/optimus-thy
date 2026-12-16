"""Informes PDF clínicos individuales y consolidados, y su verificación auditada (P04).

- Se generan al vuelo; no se guardan copias del PDF.
- Aislamiento por institución: un caso o inferencia ajenos responden 404.
- El identificador REP identifica el contenido canónico; el hash SHA-256 identifica
  el archivo exacto. Nunca se afirma firma digital.
"""

from __future__ import annotations

import hashlib
import json
import re
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse, Response
from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.models.auditoria import Auditoria
from app.models.fichas import Caso
from app.models.imagenes import DecisionMedica, Imagen, Inferencia
from app.models.usuarios import Permiso, RolPermiso, Usuario
from app.reportes.consolidado import construir_consolidado
from app.reportes.inferencia import (
    VERSION_PLANTILLA,
    _fecha,
    construir_reporte,
    imagen_utilizable,
)
from app.storage.s3 import ObjectStorage, StorageError, get_storage
from app.tiempo import ZONA_INSTITUCIONAL

router = APIRouter(tags=["reportes"])

_CABECERAS_PRIVADAS = {
    "Cache-Control": "no-store",
    "Pragma": "no-cache",
}


def _uuid(valor: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(valor)
    except ValueError:
        return None


def _error(request: Request, codigo: int, clave: str, mensaje: str) -> JSONResponse:
    return JSONResponse(
        status_code=codigo,
        content={
            "error": {"code": clave, "message": mensaje},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


def _nombre_seguro(valor: str) -> str:
    limpio = re.sub(r"[^A-Za-z0-9._-]+", "-", valor).strip("-.")
    return limpio[:80] or "caso"


def _puede_leer_clinica(db: Session, actual: SesionActual, codigo: str) -> bool:
    """Comprueba el permiso en el rol activo sin deducir identidad ni rol histórico."""
    rol = actual.rol_activo
    if rol is None:
        return False
    return bool(
        db.scalar(
            select(
                exists().where(
                    RolPermiso.rol_id == rol.id,
                    RolPermiso.permiso_id == Permiso.id,
                    Permiso.codigo == codigo,
                )
            )
        )
    )


def _huella_canonica(payload: dict[str, Any]) -> str:
    serializado = json.dumps(
        payload,
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
        default=str,
    )
    return hashlib.sha256(serializado.encode("utf-8")).hexdigest()


def _decision_snapshot(fila: DecisionMedica | None) -> dict[str, Any] | None:
    if fila is None:
        return None
    return {
        "id": str(fila.id),
        "decision": fila.decision,
        "resultado_corregido": fila.resultado_corregido,
        "observaciones": fila.observaciones,
        "creado_en": fila.creado_en.isoformat(),
        "rol_efectivo": fila.rol_efectivo,
    }


def _inferencia_snapshot(inferencia: Inferencia) -> dict[str, Any]:
    modelo = inferencia.modelo_ia
    return {
        "id": str(inferencia.id),
        "imagen_id": str(inferencia.imagen_id),
        "creado_en": inferencia.creado_en.isoformat(),
        "resultado": inferencia.resultado,
        "confianza": inferencia.confianza,
        "tiempo_ms": inferencia.tiempo_ms,
        "ancho": inferencia.ancho,
        "alto": inferencia.alto,
        "version_contrato": inferencia.version_contrato,
        "huella_modelos": inferencia.huella_modelos,
        "umbrales": inferencia.umbrales,
        "modelo": {
            "nombre": modelo.nombre if modelo else None,
            "version": modelo.version if modelo else None,
        },
        "nodulos": [
            {
                "indice": nodulo.indice,
                "clase": nodulo.clase,
                "confianza": nodulo.confianza,
                "probabilidad_benigno": nodulo.probabilidad_benigno,
                "probabilidad_maligno": nodulo.probabilidad_maligno,
                "caja": {
                    "x": nodulo.caja_x,
                    "y": nodulo.caja_y,
                    "w": nodulo.caja_w,
                    "h": nodulo.caja_h,
                },
                "region_analizada": nodulo.region_analizada,
                "pixeles_mascara": nodulo.pixeles_mascara,
            }
            for nodulo in sorted(inferencia.nodulos or [], key=lambda n: n.indice)
        ],
    }


def _decisiones_autorizadas(
    db: Session,
    actual: SesionActual,
    inferencias: list[Inferencia],
) -> tuple[dict[Any, DecisionMedica], set[Any]]:
    """Incluye conclusiones solo con lectura clínica; si falta, lo declara no verificable."""
    if not _puede_leer_clinica(db, actual, "inferencia.leer"):
        return {}, {inferencia.id for inferencia in inferencias}
    ids = [inferencia.id for inferencia in inferencias]
    filas = (
        db.query(DecisionMedica).filter(DecisionMedica.inferencia_id.in_(ids)).all() if ids else []
    )
    return {fila.inferencia_id: fila for fila in filas}, set()


def _referencia_imagen(inferencia: Inferencia, imagenes: list[Imagen]) -> str:
    imagen = getattr(inferencia, "imagen", None)
    indice = next(
        (
            posicion
            for posicion, item in enumerate(imagenes, start=1)
            if imagen and item.id == imagen.id
        ),
        0,
    )
    if imagen is None:
        return "Ecografía del caso (referencia no disponible)"
    if indice > 0:
        return f"Ecografía {indice} de {len(imagenes)} · registrada el {_fecha(imagen.creado_en)}"
    return f"Ecografía registrada el {_fecha(imagen.creado_en)}"


def _referencia_analisis(
    inferencia: Inferencia,
    indice: int,
    total: int,
) -> str:
    modelo = inferencia.modelo_ia
    nombre = f"{modelo.nombre} {modelo.version}" if modelo else "Modelo no disponible"
    return f"Análisis {indice} de {total} · {_fecha(inferencia.creado_en)} · {nombre}"


def _respuesta_pdf(
    pdf: bytes,
    *,
    nombre: str,
    report_sha256: str,
    identificador: str,
) -> Response:
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            **_CABECERAS_PRIVADAS,
            "Content-Disposition": f'attachment; filename="{nombre}"',
            "X-Reporte-Huella": report_sha256,
            "X-Reporte-Identificador": identificador,
        },
    )


@router.get("/casos/{caso_id}/inferencias/{inferencia_id}/reporte.pdf", response_model=None)
def descargar_reporte(
    request: Request,
    caso_id: str,
    inferencia_id: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("reporte.generar"))],
    storage: Annotated[ObjectStorage, Depends(get_storage)],
) -> Response | JSONResponse:
    """PDF individual de una inferencia del caso, con contexto y conclusión autorizada."""
    caso_uuid = _uuid(caso_id)
    inferencia_uuid = _uuid(inferencia_id)
    caso = (
        db.query(Caso)
        .filter(Caso.id == caso_uuid, Caso.institucion_id == actual.usuario.institucion_id)
        .first()
        if caso_uuid
        else None
    )
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")
    inferencia = (
        db.query(Inferencia)
        .filter(Inferencia.id == inferencia_uuid, Inferencia.imagen.has(caso_id=caso.id))
        .first()
        if inferencia_uuid
        else None
    )
    if inferencia is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No encontrado")

    imagenes = (
        db.query(Imagen)
        .filter(Imagen.caso_id == caso.id)
        .order_by(Imagen.creado_en, Imagen.id)
        .all()
    )
    inferencias = (
        db.query(Inferencia)
        .join(Inferencia.imagen)
        .filter(Inferencia.imagen.has(caso_id=caso.id))
        .order_by(Inferencia.creado_en, Inferencia.id)
        .all()
    )
    indice_inferencia = next(
        (
            posicion
            for posicion, item in enumerate(inferencias, start=1)
            if item.id == inferencia.id
        ),
        1,
    )
    total_inferencias = max(1, len(inferencias))
    try:
        bytes_imagen = storage.get_bytes(inferencia.imagen.ruta_s3)
    except StorageError:
        bytes_imagen = None
    imagen_incluida = bytes_imagen is not None and imagen_utilizable(bytes_imagen) is not None
    decisiones, no_incluidas = _decisiones_autorizadas(db, actual, [inferencia])
    decision = decisiones.get(inferencia.id)
    decision_incluida = inferencia.id not in no_incluidas
    generado_en = datetime.now(UTC)
    imagen_referencia = _referencia_imagen(inferencia, imagenes)
    analisis_referencia = _referencia_analisis(inferencia, indice_inferencia, total_inferencias)

    payload = {
        "tipo": "individual",
        "version_plantilla": VERSION_PLANTILLA,
        "paciente_codigo": caso.paciente.seudonimo,
        "caso_codigo": caso.codigo_caso,
        "ecografia_referencia": imagen_referencia,
        "analisis_referencia": analisis_referencia,
        "inferencia": _inferencia_snapshot(inferencia),
        "imagen_incluida": imagen_incluida,
        "imagen_sha256": (
            hashlib.sha256(bytes_imagen).hexdigest() if imagen_incluida and bytes_imagen else None
        ),
        "decision_incluida": decision_incluida,
        "decision": _decision_snapshot(decision) if decision_incluida else None,
        "aviso_tirads": bool(
            caso.ficha_clinica is not None and caso.ficha_clinica.tirads_puntaje is not None
        ),
    }
    content_sha256 = _huella_canonica(payload)
    identificador = f"REP-{content_sha256[:12]}"
    pdf = construir_reporte(
        paciente_codigo=caso.paciente.seudonimo,
        caso_codigo=caso.codigo_caso,
        inferencia=inferencia,
        usuario=actual.usuario.email,
        imagen=bytes_imagen,
        generado_en=generado_en,
        aviso_tirads=bool(payload["aviso_tirads"]),
        identificador=identificador,
        decision=decision if decision_incluida else None,
        decision_incluida=decision_incluida,
        imagen_referencia=imagen_referencia,
        analisis_referencia=analisis_referencia,
    )
    report_sha256 = hashlib.sha256(pdf).hexdigest()
    registrar(
        db,
        request,
        AuditAction.REPORT_DOWNLOAD,
        AuditModule.INFERENCE,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.REPORT,
        objeto_id=inferencia.id,
        detalles={
            "report_kind": "individual",
            "report_sha256": report_sha256,
            "content_sha256": content_sha256,
            "template_version": VERSION_PLANTILLA,
            "resource_count": 1,
            "case_id": str(caso.id),
            "decision_incluida": decision_incluida,
            "imagen_incluida": imagen_incluida,
        },
    )
    codigo_seguro = _nombre_seguro(caso.codigo_caso)
    fecha_local = inferencia.creado_en.astimezone(ZONA_INSTITUCIONAL).strftime("%Y%m%d-%H%M%S")
    nombre = f"reporte-{codigo_seguro}-{fecha_local}-{str(inferencia.id)[:8]}-{identificador}.pdf"
    return _respuesta_pdf(
        pdf,
        nombre=nombre,
        report_sha256=report_sha256,
        identificador=identificador,
    )


@router.get("/casos/{caso_id}/reporte.pdf", response_model=None)
def descargar_reporte_consolidado(
    request: Request,
    caso_id: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("reporte.generar"))],
) -> Response | JSONResponse:
    """PDF consolidado sin imágenes con cada análisis y su conclusión autorizada."""
    caso_uuid = _uuid(caso_id)
    caso = (
        db.query(Caso)
        .filter(Caso.id == caso_uuid, Caso.institucion_id == actual.usuario.institucion_id)
        .first()
        if caso_uuid
        else None
    )
    if caso is None:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No se encontró el recurso.")

    inferencias = (
        db.query(Inferencia)
        .join(Inferencia.imagen)
        .filter(Inferencia.imagen.has(caso_id=caso.id))
        .order_by(Inferencia.creado_en, Inferencia.id)
        .all()
    )
    if not inferencias:
        return _error(
            request,
            status.HTTP_409_CONFLICT,
            "sin_inferencias",
            "El caso no tiene inferencias para consolidar.",
        )
    imagenes = (
        db.query(Imagen)
        .filter(Imagen.caso_id == caso.id)
        .order_by(Imagen.creado_en, Imagen.id)
        .all()
    )
    decisiones, no_incluidas = _decisiones_autorizadas(db, actual, inferencias)
    imagenes_referencia = {
        inferencia.id: _referencia_imagen(inferencia, imagenes) for inferencia in inferencias
    }
    analisis_referencias = {
        inferencia.id: _referencia_analisis(inferencia, indice, len(inferencias))
        for indice, inferencia in enumerate(inferencias, start=1)
    }
    generado_en = datetime.now(UTC)
    aviso_tirads = bool(
        caso.ficha_clinica is not None and caso.ficha_clinica.tirads_puntaje is not None
    )
    payload = {
        "tipo": "consolidado",
        "version_plantilla": VERSION_PLANTILLA,
        "paciente_codigo": caso.paciente.seudonimo,
        "caso_codigo": caso.codigo_caso,
        "incluye_imagenes": False,
        "aviso_tirads": aviso_tirads,
        "inferencias": [
            {
                "inferencia": _inferencia_snapshot(inferencia),
                "ecografia_referencia": imagenes_referencia[inferencia.id],
                "analisis_referencia": analisis_referencias[inferencia.id],
                "decision_incluida": inferencia.id not in no_incluidas,
                "decision": (
                    _decision_snapshot(decisiones.get(inferencia.id))
                    if inferencia.id not in no_incluidas
                    else None
                ),
            }
            for inferencia in inferencias
        ],
    }
    content_sha256 = _huella_canonica(payload)
    identificador = f"REP-{content_sha256[:12]}"
    pdf = construir_consolidado(
        paciente_codigo=caso.paciente.seudonimo,
        caso_codigo=caso.codigo_caso,
        inferencias=inferencias,
        usuario=actual.usuario.email,
        generado_en=generado_en,
        identificador=identificador,
        aviso_tirads=aviso_tirads,
        decisiones=decisiones,
        decisiones_no_incluidas=no_incluidas,
        imagenes_referencia=imagenes_referencia,
        analisis_referencias=analisis_referencias,
    )
    report_sha256 = hashlib.sha256(pdf).hexdigest()
    registrar(
        db,
        request,
        AuditAction.REPORT_DOWNLOAD,
        AuditModule.INFERENCE,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.REPORT,
        objeto_id=caso.id,
        detalles={
            "report_kind": "consolidado",
            "report_sha256": report_sha256,
            "content_sha256": content_sha256,
            "template_version": VERSION_PLANTILLA,
            "resource_count": len(inferencias),
            "case_id": str(caso.id),
            "decisiones_incluidas": len(decisiones),
        },
    )
    codigo_seguro = _nombre_seguro(caso.codigo_caso)
    marca = generado_en.astimezone(ZONA_INSTITUCIONAL).strftime("%Y%m%d-%H%M%S")
    nombre = f"reporte-{codigo_seguro}-{marca}-consolidado.pdf"
    return _respuesta_pdf(
        pdf,
        nombre=nombre,
        report_sha256=report_sha256,
        identificador=identificador,
    )


def _caso_de_evento(db: Session, evento: Auditoria) -> Caso | None:
    """Resuelve el caso de eventos nuevos y de los históricos individuales/consolidados."""
    detalles = evento.detalles or {}
    case_id = detalles.get("case_id")
    if isinstance(case_id, str):
        caso_uuid = _uuid(case_id)
        if caso_uuid is not None:
            caso = db.query(Caso).filter(Caso.id == caso_uuid).first()
            if caso is not None:
                return caso
    entidad = _uuid(evento.entidad_id or "")
    if entidad is None:
        return None
    caso = db.query(Caso).filter(Caso.id == entidad).first()
    if caso is not None:
        return caso
    inferencia = db.query(Inferencia).filter(Inferencia.id == entidad).first()
    if inferencia is None:
        return None
    return db.query(Caso).filter(Caso.id == inferencia.imagen.caso_id).first()


@router.get("/reportes/{valor}", response_model=None)
def verificar_reporte(
    request: Request,
    valor: str,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("reporte.generar"))],
) -> JSONResponse:
    filtro = [
        Auditoria.institucion_id == actual.usuario.institucion_id,
        Auditoria.accion.endswith("REPORT_DOWNLOAD"),
    ]
    identificador: str | None = None
    es_huella_exacta = False
    if re.fullmatch(r"[0-9a-fA-F]{64}", valor):
        filtro.append(Auditoria.detalles.op("->>")("report_sha256") == valor.lower())
        es_huella_exacta = True
    else:
        coincidencia = re.fullmatch(r"REP-([0-9a-fA-F]{12})", valor)
        if coincidencia is None:
            return _error(
                request, status.HTTP_404_NOT_FOUND, "not_found", "No se encontró el recurso."
            )
        prefijo = coincidencia.group(1).lower()
        filtro.append(Auditoria.detalles.op("->>")("content_sha256").startswith(prefijo))
        identificador = f"REP-{prefijo}"
    eventos = db.query(Auditoria).filter(*filtro).order_by(Auditoria.ocurrido_en.desc()).all()
    if not eventos:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No se encontró el recurso.")
    contenidos = {
        str((evento.detalles or {}).get("content_sha256") or "")
        for evento in eventos
        if (evento.detalles or {}).get("content_sha256")
    }
    if not es_huella_exacta and len(contenidos) > 1:
        return _error(
            request,
            status.HTTP_409_CONFLICT,
            "identificador_ambiguo",
            "El identificador coincide con más de un contenido auditado; usa la huella SHA-256.",
        )
    evento = eventos[0]
    caso = _caso_de_evento(db, evento)
    if caso is None or caso.institucion_id != actual.usuario.institucion_id:
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No se encontró el recurso.")
    usuario = db.query(Usuario).filter(Usuario.id == evento.usuario_id).first()
    detalles = evento.detalles or {}
    cantidad = detalles.get("resource_count")
    if not isinstance(cantidad, int) or isinstance(cantidad, bool):
        return _error(request, status.HTTP_404_NOT_FOUND, "not_found", "No se encontró el recurso.")
    content_sha256 = str(detalles.get("content_sha256") or "")
    identificador = identificador or f"REP-{content_sha256[:12]}"
    huellas = sorted(
        {
            str((fila.detalles or {}).get("report_sha256"))
            for fila in eventos
            if (fila.detalles or {}).get("report_sha256")
        }
    )
    huella_archivo = (
        str(detalles.get("report_sha256") or "") if es_huella_exacta or len(huellas) <= 1 else ""
    )
    return JSONResponse(
        {
            "valido": True,
            "identificador": identificador,
            "huella_archivo": huella_archivo,
            "huellas_archivo": huellas,
            "caso_codigo": caso.codigo_caso,
            "generado_en": evento.ocurrido_en.isoformat(),
            "usuario": usuario.email if usuario else "",
            "inferencias": cantidad,
            "descargas": len(eventos),
            "tipo_verificacion": "huella_exacta" if es_huella_exacta else "identificador_contenido",
            "integridad_archivo_verificada": es_huella_exacta,
            "content_sha256": content_sha256,
            "nota": (
                "La huella SHA-256 coincide con una descarga auditada."
                if es_huella_exacta
                else "El identificador REP acredita el contenido incluido; no prueba la integridad "
                "del archivo descargado."
            ),
        }
    )
