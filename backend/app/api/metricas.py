"""Agregados de acuerdo entre inferencias y decisiones médicas registradas."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Literal, cast

import sqlalchemy as sa
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.http import registrar
from app.auth.deps import SesionActual, requiere_permiso
from app.db import session_dep
from app.investigacion.cohortes import casos_de_cohorte
from app.models.cohortes import CohorteInvestigacion
from app.models.fichas import Caso
from app.models.imagenes import DecisionMedica, Imagen, Inferencia, ModeloIA, Nodulo

router = APIRouter(tags=["investigacion"])


def _error(request: Request, codigo: str, mensaje: str) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={
            "error": {"code": codigo, "message": mensaje},
            "request_id": getattr(request.state, "request_id", "-"),
        },
    )


Resultado = Literal["benigno", "maligno", "sin_nodulo"]
_RESULTADOS: tuple[Resultado, ...] = ("benigno", "maligno", "sin_nodulo")


class ModeloMetricasOut(BaseModel):
    id: str
    nombre: str
    version: str
    hash_pesos: str


class ConteoResultadoOut(BaseModel):
    resultado: Resultado
    total: int
    acepta: int
    corrige: int
    descarta: int
    pendiente: int


class PuntoRocOut(BaseModel):
    fpr: float
    tpr: float


class RocOut(BaseModel):
    auc: float | None
    puntos: list[PuntoRocOut]


class MuestraOut(BaseModel):
    """Unidad y composición de la muestra usada por las visualizaciones."""

    unidad: Literal["inferencia"]
    total: int
    positivos: int
    negativos: int
    excluidos: int
    referencia: Literal["decision_medica"]


class DistribucionOut(BaseModel):
    rango: str
    negativos: int
    positivos: int


class MetricasModeloOut(BaseModel):
    modelo: ModeloMetricasOut
    total: int
    acepta: int
    corrige: int
    descarta: int
    pendiente: int
    acuerdo: float | None
    por_resultado: list[ConteoResultadoOut]
    muestra: MuestraOut
    roc_motivo: str | None
    roc: RocOut
    distribucion: list[DistribucionOut]


@dataclass(slots=True)
class _Conteo:
    total: int = 0
    acepta: int = 0
    corrige: int = 0
    descarta: int = 0
    pendiente: int = 0


@dataclass(slots=True)
class _AcumuladoModelo:
    modelo: ModeloMetricasOut
    total: int = 0
    acepta: int = 0
    corrige: int = 0
    descarta: int = 0
    pendiente: int = 0
    por_resultado: dict[Resultado, _Conteo] = field(
        default_factory=lambda: {resultado: _Conteo() for resultado in _RESULTADOS}
    )


_RANGOS_DISTRIBUCION = (
    (0.0, 0.2, "0.0-0.2"),
    (0.2, 0.4, "0.2-0.4"),
    (0.4, 0.6, "0.4-0.6"),
    (0.6, 0.8, "0.6-0.8"),
    (0.8, 1.0, "0.8-1.0"),
)


def _verdad_clinica(decision: str, resultado: str, resultado_corregido: str | None) -> bool | None:
    """Etiqueta binaria de la referencia clínica; ``None`` si no es concluyente."""
    if decision == "acepta":
        return resultado == "maligno"
    if decision == "corrige":
        if resultado_corregido == "maligno":
            return True
        if resultado_corregido == "benigno":
            return False
    return None


def _pares_por_modelo(
    db: Session,
    actual: SesionActual,
    casos_cohorte: set[uuid.UUID] | None,
    desde: date | None,
    hasta: date | None,
    modelo: uuid.UUID | None,
) -> dict[str, list[tuple[float, bool]]]:
    """Pares (probabilidad de malignidad, verdad clínica) para ROC y distribución.

    Solo entran inferencias benignas o malignas con referencia concluyente. La
    consulta es analítica y recorre las filas necesarias; no altera los conteos
    agregados que se calculan en SQL.
    """
    consulta = (
        db.query(
            Inferencia.modelo_ia_id,
            Inferencia.id,
            Inferencia.resultado,
            sa.func.max(Nodulo.probabilidad_maligno),
            DecisionMedica.decision,
            DecisionMedica.resultado_corregido,
        )
        .join(Imagen, Imagen.id == Inferencia.imagen_id)
        .join(Caso, Caso.id == Imagen.caso_id)
        .join(Nodulo, Nodulo.inferencia_id == Inferencia.id)
        .join(DecisionMedica, DecisionMedica.inferencia_id == Inferencia.id)
        .filter(
            Caso.institucion_id == actual.usuario.institucion_id,
            Inferencia.resultado.in_(("benigno", "maligno")),
            Nodulo.probabilidad_maligno.is_not(None),
            DecisionMedica.decision.in_(("acepta", "corrige")),
        )
        .group_by(
            Inferencia.modelo_ia_id,
            Inferencia.id,
            Inferencia.resultado,
            DecisionMedica.decision,
            DecisionMedica.resultado_corregido,
        )
    )
    if casos_cohorte is not None:
        consulta = consulta.filter(Caso.id.in_(casos_cohorte))
    if desde is not None:
        consulta = consulta.filter(
            Inferencia.creado_en >= datetime.combine(desde, time.min, tzinfo=UTC)
        )
    if hasta is not None:
        consulta = consulta.filter(
            Inferencia.creado_en < datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=UTC)
        )
    if modelo is not None:
        consulta = consulta.filter(Inferencia.modelo_ia_id == modelo)

    pares: dict[str, list[tuple[float, bool]]] = {}
    for modelo_id, _inferencia_id, resultado, score, decision, corregido in consulta.all():
        verdad = _verdad_clinica(decision, resultado, corregido)
        if verdad is None or score is None:
            continue
        pares.setdefault(str(modelo_id), []).append((float(score), verdad))
    return pares


def _candidatas_por_modelo(
    db: Session,
    actual: SesionActual,
    casos_cohorte: set[uuid.UUID] | None,
    desde: date | None,
    hasta: date | None,
    modelo: uuid.UUID | None,
) -> dict[str, int]:
    """Inferencias benignas o malignas del universo, tengan o no nódulo evaluable."""
    consulta = (
        db.query(Inferencia.modelo_ia_id, sa.func.count(Inferencia.id))
        .join(Imagen, Imagen.id == Inferencia.imagen_id)
        .join(Caso, Caso.id == Imagen.caso_id)
        .filter(
            Caso.institucion_id == actual.usuario.institucion_id,
            Inferencia.resultado.in_(("benigno", "maligno")),
        )
    )
    if casos_cohorte is not None:
        consulta = consulta.filter(Caso.id.in_(casos_cohorte))
    if desde is not None:
        consulta = consulta.filter(
            Inferencia.creado_en >= datetime.combine(desde, time.min, tzinfo=UTC)
        )
    if hasta is not None:
        consulta = consulta.filter(
            Inferencia.creado_en < datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=UTC)
        )
    if modelo is not None:
        consulta = consulta.filter(Inferencia.modelo_ia_id == modelo)
    return {
        str(modelo_id): int(total)
        for modelo_id, total in consulta.group_by(Inferencia.modelo_ia_id)
    }


_MOTIVO_SIN_ROC = (
    "La decisión médica registrada no es una referencia diagnóstica independiente; "
    "ROC y AUC se ocultan hasta disponer de una referencia validada."
)


def _distribucion(pares: list[tuple[float, bool]]) -> list[DistribucionOut]:
    """Recuentos por intervalo de probabilidad de malignidad."""
    bins = [
        DistribucionOut(rango=rango, negativos=0, positivos=0)
        for _, _, rango in _RANGOS_DISTRIBUCION
    ]
    for score, verdad in pares:
        indice = min(int(score * len(_RANGOS_DISTRIBUCION)), len(_RANGOS_DISTRIBUCION) - 1)
        if verdad:
            bins[indice].positivos += 1
        else:
            bins[indice].negativos += 1
    return bins


@router.get("/investigacion/modelos", response_model=list[ModeloMetricasOut])
def listar_modelos_investigacion(
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("investigacion.leer"))],
) -> list[ModeloMetricasOut]:
    """Modelos con inferencias en la institución, para los filtros de investigación."""
    filas = (
        db.query(ModeloIA)
        .join(Inferencia, Inferencia.modelo_ia_id == ModeloIA.id)
        .join(Imagen, Imagen.id == Inferencia.imagen_id)
        .join(Caso, Caso.id == Imagen.caso_id)
        .filter(Caso.institucion_id == actual.usuario.institucion_id)
        .distinct()
        .order_by(ModeloIA.nombre, ModeloIA.version, ModeloIA.id)
        .all()
    )
    return [
        ModeloMetricasOut(
            id=str(modelo.id),
            nombre=modelo.nombre,
            version=modelo.version,
            hash_pesos=modelo.hash_pesos,
        )
        for modelo in filas
    ]


@router.get("/investigacion/metricas", response_model=list[MetricasModeloOut])
def consultar_metricas(
    request: Request,
    db: Annotated[Session, Depends(session_dep)],
    actual: Annotated[SesionActual, Depends(requiere_permiso("investigacion.leer"))],
    desde: Annotated[date | None, Query()] = None,
    hasta: Annotated[date | None, Query()] = None,
    modelo: Annotated[uuid.UUID | None, Query()] = None,
    cohorte_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[MetricasModeloOut] | JSONResponse:
    """Cuenta decisiones por modelo, opcionalmente limitadas a una cohorte propia."""
    casos_cohorte: set[uuid.UUID] | None = None
    if cohorte_id is not None:
        cohorte = (
            db.query(CohorteInvestigacion)
            .filter(
                CohorteInvestigacion.id == cohorte_id,
                CohorteInvestigacion.institucion_id == actual.usuario.institucion_id,
            )
            .one_or_none()
        )
        if cohorte is None:
            return _error(request, "not_found", "La cohorte no está disponible.")
        casos_cohorte = {caso.id for caso in casos_de_cohorte(db, actual, cohorte.filtros)}
    inferencias = (
        db.query(
            Inferencia.id.label("inferencia_id"),
            Inferencia.modelo_ia_id.label("modelo_id"),
            Inferencia.resultado.label("resultado"),
            DecisionMedica.decision.label("decision"),
        )
        .join(Imagen, Imagen.id == Inferencia.imagen_id)
        .join(Caso, Caso.id == Imagen.caso_id)
        .outerjoin(DecisionMedica, DecisionMedica.inferencia_id == Inferencia.id)
        .filter(Caso.institucion_id == actual.usuario.institucion_id)
    )
    if casos_cohorte is not None:
        inferencias = inferencias.filter(Caso.id.in_(casos_cohorte))
    if desde is not None:
        inferencias = inferencias.filter(
            Inferencia.creado_en >= datetime.combine(desde, time.min, tzinfo=UTC)
        )
    if hasta is not None:
        inferencias = inferencias.filter(
            Inferencia.creado_en < datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=UTC)
        )
    filas_inferencias = inferencias.subquery()

    consulta = db.query(
        ModeloIA.id,
        ModeloIA.nombre,
        ModeloIA.version,
        ModeloIA.hash_pesos,
        filas_inferencias.c.resultado,
        filas_inferencias.c.decision,
        sa.func.count(filas_inferencias.c.inferencia_id),
    ).outerjoin(filas_inferencias, filas_inferencias.c.modelo_id == ModeloIA.id)
    if modelo is not None:
        consulta = consulta.filter(ModeloIA.id == modelo)
    filas = (
        consulta.group_by(
            ModeloIA.id,
            ModeloIA.nombre,
            ModeloIA.version,
            ModeloIA.hash_pesos,
            filas_inferencias.c.resultado,
            filas_inferencias.c.decision,
        )
        .order_by(
            ModeloIA.nombre,
            ModeloIA.version,
            ModeloIA.id,
            filas_inferencias.c.resultado,
            filas_inferencias.c.decision,
        )
        .all()
    )
    pares_por_modelo = _pares_por_modelo(db, actual, casos_cohorte, desde, hasta, modelo)
    candidatas_por_modelo = _candidatas_por_modelo(db, actual, casos_cohorte, desde, hasta, modelo)

    acumulados: dict[uuid.UUID, _AcumuladoModelo] = {}
    for modelo_id, nombre, version, hash_pesos, resultado, decision, cantidad in filas:
        acumulado = acumulados.get(modelo_id)
        if acumulado is None:
            acumulado = _AcumuladoModelo(
                modelo=ModeloMetricasOut(
                    id=str(modelo_id),
                    nombre=nombre,
                    version=version,
                    hash_pesos=hash_pesos,
                )
            )
            acumulados[modelo_id] = acumulado
        if resultado is None:
            continue

        total = int(cantidad)
        acumulado.total += total
        conteo = acumulado.por_resultado[cast(Resultado, resultado)]
        conteo.total += total
        if decision is None:
            acumulado.pendiente += total
            conteo.pendiente += total
        elif decision == "acepta":
            acumulado.acepta += total
            conteo.acepta += total
        elif decision == "corrige":
            acumulado.corrige += total
            conteo.corrige += total
        else:
            acumulado.descarta += total
            conteo.descarta += total

    respuesta = []
    for acumulado in acumulados.values():
        pares = pares_por_modelo.get(acumulado.modelo.id, [])
        positivos = sum(1 for _, verdad in pares if verdad)
        total_candidatas = candidatas_por_modelo.get(acumulado.modelo.id, len(pares))
        respuesta.append(
            MetricasModeloOut(
                modelo=acumulado.modelo,
                total=acumulado.total,
                acepta=acumulado.acepta,
                corrige=acumulado.corrige,
                descarta=acumulado.descarta,
                pendiente=acumulado.pendiente,
                acuerdo=round(acumulado.acepta / acumulado.total, 4) if acumulado.total else None,
                por_resultado=[
                    ConteoResultadoOut(
                        resultado=resultado,
                        total=acumulado.por_resultado[resultado].total,
                        acepta=acumulado.por_resultado[resultado].acepta,
                        corrige=acumulado.por_resultado[resultado].corrige,
                        descarta=acumulado.por_resultado[resultado].descarta,
                        pendiente=acumulado.por_resultado[resultado].pendiente,
                    )
                    for resultado in _RESULTADOS
                ],
                muestra=MuestraOut(
                    unidad="inferencia",
                    total=total_candidatas,
                    positivos=positivos,
                    negativos=len(pares) - positivos,
                    excluidos=max(0, total_candidatas - len(pares)),
                    referencia="decision_medica",
                ),
                roc_motivo=_MOTIVO_SIN_ROC,
                roc=RocOut(auc=None, puntos=[]),
                distribucion=_distribucion(pares),
            )
        )
    registrar(
        db,
        request,
        AuditAction.INFERENCE_READ,
        AuditModule.INFERENCE,
        usuario=actual.usuario,
        rol=actual.rol_activo.nombre if actual.rol_activo else None,
        tipo_objeto=AuditObjectType.INFERENCE,
        detalles={"resource_count": sum(acumulado.total for acumulado in acumulados.values())},
    )
    return respuesta
