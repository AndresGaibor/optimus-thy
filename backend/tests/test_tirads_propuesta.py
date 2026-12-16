"""Pruebas de la propuesta TI-RADS v2 inactiva y del régimen protegido P03-B19."""

# ruff: noqa: F811
from __future__ import annotations

from itertools import combinations, product

import pytest
from fastapi.testclient import TestClient
from test_decisiones import _caso, _entrar, mundo  # noqa: F401
from test_ficha_variables import COMBINACION_COMPLETA, _guardar

from app.api.fichas import _puntaje_tirads
from app.models.fichas import FichaClinica
from app.tirads_propuesta import (
    PUNTAJE_MAXIMO_V2,
    PUNTOS_COMPOSICION_V2,
    PUNTOS_ECOGENICIDAD_V2,
    PUNTOS_FOCOS_V2,
    PUNTOS_FORMA_V2,
    PUNTOS_MARGENES_V2,
    VERSION_PROTOCOLO,
    categoria_tirads_propuesta_v2,
    puntaje_tirads_propuesta_v2,
)

FOCOS_APLICABLES = ("macrocalcificaciones", "calcificaciones_perifericas", "puntiformes")


def _base(composicion: str, ecogenicidad: str, forma: str, margenes: str) -> int:
    return (
        PUNTOS_COMPOSICION_V2[composicion]
        + PUNTOS_ECOGENICIDAD_V2[ecogenicidad]
        + PUNTOS_FORMA_V2[forma]
        + PUNTOS_MARGENES_V2[margenes]
    )


@pytest.mark.parametrize(
    "focos",
    [
        *(
            combinacion
            for cantidad in range(1, len(FOCOS_APLICABLES) + 1)
            for combinacion in combinations(FOCOS_APLICABLES, cantidad)
        ),
        ("ninguno",),
    ],
)
def test_propuesta_suma_todas_las_combinaciones_validas_de_focos(focos: tuple[str, ...]) -> None:
    esperado = sum(PUNTOS_FOCOS_V2[foco] for foco in focos)
    assert (
        puntaje_tirads_propuesta_v2(
            composicion="quistico",
            ecogenicidad="anecoico",
            forma="mas_ancha_que_alta",
            margenes="lisos",
            focos=focos,
        )
        == esperado
    )


def test_propuesta_cubre_todas_las_combinaciones_de_columnas() -> None:
    focos = [*list(FOCOS_APLICABLES), "ninguno"]
    combinaciones = product(
        PUNTOS_COMPOSICION_V2,
        PUNTOS_ECOGENICIDAD_V2,
        PUNTOS_FORMA_V2,
        PUNTOS_MARGENES_V2,
        focos,
    )
    total = 0
    for composicion, ecogenicidad, forma, margenes, foco in combinaciones:
        total += 1
        assert (
            puntaje_tirads_propuesta_v2(
                composicion=composicion,
                ecogenicidad=ecogenicidad,
                forma=forma,
                margenes=margenes,
                focos=[foco],
            )
            == _base(composicion, ecogenicidad, forma, margenes) + PUNTOS_FOCOS_V2[foco]
        )
    assert total == 4 * 5 * 2 * 5 * 4


def test_propuesta_calcula_maximo_y_fronteras_de_categoria() -> None:
    assert VERSION_PROTOCOLO == "acr-2017-protocolo-v2"
    assert PUNTAJE_MAXIMO_V2 == 17
    assert (
        puntaje_tirads_propuesta_v2(
            composicion="solido",
            ecogenicidad="muy_hipoecoico",
            forma="mas_alta_que_ancha",
            margenes="extension_extratiroidea",
            focos=FOCOS_APLICABLES,
        )
        == PUNTAJE_MAXIMO_V2
    )
    assert [categoria_tirads_propuesta_v2(p) for p in (0, 1, 2, 3, 4, 6, 7, 17)] == [
        "TR1",
        "TR1",
        "TR2",
        "TR3",
        "TR4",
        "TR4",
        "TR5",
        "TR5",
    ]


def test_propuesta_rechaza_ninguno_combinado_y_datos_ausentes() -> None:
    with pytest.raises(ValueError):
        puntaje_tirads_propuesta_v2(
            composicion="mixto",
            ecogenicidad="hipoecoico",
            forma="mas_ancha_que_alta",
            margenes="lisos",
            focos=["ninguno", "puntiformes"],
        )
    with pytest.raises(ValueError):
        puntaje_tirads_propuesta_v2(
            composicion="mixto",
            ecogenicidad="hipoecoico",
            forma="mas_ancha_que_alta",
            margenes="lisos",
            focos=["desconocido"],
        )
    assert (
        puntaje_tirads_propuesta_v2(
            composicion="mixto",
            ecogenicidad="hipoecoico",
            forma="mas_ancha_que_alta",
            margenes="lisos",
            focos=[],
        )
        is None
    )
    assert (
        puntaje_tirads_propuesta_v2(
            composicion=None,
            ecogenicidad="hipoecoico",
            forma="mas_ancha_que_alta",
            margenes="lisos",
            focos=["puntiformes"],
        )
        is None
    )


def test_regla_vigente_conserva_su_comportamiento() -> None:
    ficha = FichaClinica(
        composicion_nodulo="mixto",
        ecogenicidad="hipoecoico",
        forma_nodulo="mas_ancha_que_alta",
        margenes_nodulo="lobulados",
        focos_ecogenicos=["macrocalcificaciones", "puntiformes"],
    )
    assert _puntaje_tirads(ficha) == 8


def test_edicion_no_tirads_conserva_puntaje_guardado(client: TestClient, mundo, db_session) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    creado = _guardar(client, caso_id, COMBINACION_COMPLETA)
    assert creado.status_code == 200, creado.text
    assert creado.json()["ficha"]["tirads_puntaje"] == 7

    # Simula un puntaje histórico previo a cualquier cambio de regla.
    ficha = db_session.query(FichaClinica).filter_by(caso_id=caso_id).one()
    ficha.tirads_puntaje = 5
    db_session.commit()

    actualizado = _guardar(client, caso_id, {"tsh": "9.999"})
    assert actualizado.status_code == 200, actualizado.text
    assert actualizado.json()["ficha"]["tirads_puntaje"] == 5

    cambio_tirads = _guardar(client, caso_id, {"focos_ecogenicos": ["puntiformes"]})
    assert cambio_tirads.status_code == 200, cambio_tirads.text
    assert cambio_tirads.json()["ficha"]["tirads_puntaje"] == 8
