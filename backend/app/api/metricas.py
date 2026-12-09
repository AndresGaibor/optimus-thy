"""Agregados de acuerdo entre inferencias y decisiones médicas registradas."""

from __future__ import annotations

import itertools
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
from app.models.imagenes import DecisionMedica, Imagen, Inferencia, ModeloIA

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


def _score_maligno(resultado: str, confianza: float | None) -> float | None:
    """Probabilidad de malignidad a partir de la clase predicha y su confianza."""
    if confianza is None:
        return None
    score = confianza if resultado == "maligno" else 1.0 - confianza
    return round(min(1.0, max(0.0, score)), 6)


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
            Inferencia.resultado,
            Inferencia.confianza,
            DecisionMedica.decision,
            DecisionMedica.resultado_corregido,
        )
        .join(Imagen, Imagen.id == Inferencia.imagen_id)
        .join(Caso, Caso.id == Imagen.caso_id)
        .join(DecisionMedica, DecisionMedica.inferencia_id == Inferencia.id)
        .filter(
            Caso.institucion_id == actual.usuario.institucion_id,
            Inferencia.resultado.in_(("benigno", "maligno")),
            Inferencia.confianza.is_not(None),
            DecisionMedica.decision.in_(("acepta", "corrige")),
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
    for modelo_id, resultado, confianza, decision, corregido in consulta.all():
        verdad = _verdad_clinica(decision, resultado, corregido)
        score = _score_maligno(resultado, confianza)
        if verdad is None or score is None:
            continue
        pares.setdefault(str(modelo_id), []).append((score, verdad))
    return pares


def _curva_roc(pares: list[tuple[float, bool]]) -> RocOut:
    """Curva ROC por umbrales descendentes y AUC trapezoidal."""
    positivos = sum(1 for _, verdad in pares if verdad)
    negativos = len(pares) - positivos
    if not positivos or not negativos:
        return RocOut(auc=None, puntos=[])

    por_score: dict[float, list[int]] = {}
    for score, verdad in pares:
        conteo = por_score.setdefault(score, [0, 0])
        conteo[0 if verdad else 1] += 1

    puntos: list[tuple[float, float]] = [(0.0, 0.0)]
    verdaderos = 0
    falsos = 0
    for score in sorted(por_score, reverse=True):
        verdaderos += por_score[score][0]
        falsos += por_score[score][1]
        punto = (falsos / negativos, verdaderos / positivos)
        if punto != puntos[-1]:
            puntos.append(punto)
    if puntos[-1] != (1.0, 1.0):
        puntos.append((1.0, 1.0))

    area = sum(
        (fpr_siguiente - fpr_actual) * (tpr_actual + tpr_siguiente) / 2
        for (fpr_actual, tpr_actual), (fpr_siguiente, tpr_siguiente) in itertools.pairwise(puntos)
    )
    return RocOut(
        auc=round(area, 4),
        puntos=[PuntoRocOut(fpr=round(fpr, 4), tpr=round(tpr, 4)) for fpr, tpr in puntos],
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

    respuesta = [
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
            roc=_curva_roc(pares_por_modelo.get(acumulado.modelo.id, [])),
            distribucion=_distribucion(pares_por_modelo.get(acumulado.modelo.id, [])),
        )
        for acumulado in acumulados.values()
    ]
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
