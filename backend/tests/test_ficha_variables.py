"""Variables clínicas y demográficas de la ficha (RF-CLI-01, RF-CLI-11)."""

# ruff: noqa: F811
from __future__ import annotations

from datetime import date

import pytest
from fastapi.testclient import TestClient
from test_decisiones import PACIENTE, _caso, _entrar, mundo  # noqa: F401

from app.models.fichas import FichaVersion

NACIMIENTO = date.fromisoformat(PACIENTE["fecha_nacimiento"])

COMBINACION_COMPLETA = {
    "sexo": "femenino",
    "antecedente_familiar_cancer_tiroideo": True,
    "composicion_nodulo": "mixto",
    "ecogenicidad": "hipoecoico",
    "forma_nodulo": "mas_ancha_que_alta",
    "margenes_nodulo": "lobulados",
    "focos_ecogenicos": ["macrocalcificaciones"],
}


def _edad_esperada() -> int:
    hoy = date.today()
    return hoy.year - NACIMIENTO.year - ((hoy.month, hoy.day) < (NACIMIENTO.month, NACIMIENTO.day))


def _guardar(client: TestClient, caso_id: str, cuerpo: dict[str, object]):
    return client.patch(f"/casos/{caso_id}/ficha", json=cuerpo)


def test_guarda_y_devuelve_las_variables_clinicas(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    guardado = _guardar(
        client,
        caso_id,
        {
            **COMBINACION_COMPLETA,
            "bethesda": "II",
            "resultado_histopatologico": "benigno",
            "estado_malignidad": "benigno",
            "tsh": "2.300",
        },
    )

    assert guardado.status_code == 200, guardado.text
    ficha = guardado.json()["ficha"]
    assert ficha["sexo"] == "femenino"
    assert ficha["antecedente_familiar_cancer_tiroideo"] is True
    assert ficha["focos_ecogenicos"] == ["macrocalcificaciones"]
    assert ficha["estado_malignidad"] == "benigno"
    assert ficha["tirads_puntaje"] == 7

    lectura = client.get(f"/casos/{caso_id}/ficha")
    assert lectura.status_code == 200, lectura.text
    assert lectura.json()["ficha"]["sexo"] == "femenino"
    assert lectura.json()["ficha"]["tsh"] == "2.300"


def test_la_edad_se_deriva_de_la_fecha_de_nacimiento(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"sexo": "masculino"})

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["edad_anios"] == _edad_esperada()


def test_la_edad_no_se_puede_fijar_desde_el_cliente(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"edad_anios": 30})

    assert respuesta.status_code == 422


def test_el_puntaje_se_recalcula_al_cambiar_una_caracteristica(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    assert _guardar(client, caso_id, COMBINACION_COMPLETA).status_code == 200

    actualizado = _guardar(client, caso_id, {"composicion_nodulo": "solido"})

    assert actualizado.status_code == 200, actualizado.text
    assert actualizado.json()["ficha"]["tirads_puntaje"] == 8


def test_el_puntaje_queda_nulo_si_falta_una_caracteristica(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    incompleta = dict(COMBINACION_COMPLETA)
    incompleta.pop("margenes_nodulo")

    respuesta = _guardar(client, caso_id, incompleta)

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["tirads_puntaje"] is None


def test_los_focos_multiples_usan_el_mayor_puntaje(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(
        client,
        caso_id,
        {
            **COMBINACION_COMPLETA,
            "focos_ecogenicos": ["macrocalcificaciones", "puntiformes"],
        },
    )

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["focos_ecogenicos"] == [
        "macrocalcificaciones",
        "puntiformes",
    ]
    assert respuesta.json()["ficha"]["tirads_puntaje"] == 8


def test_ninguno_no_se_combina_con_otros_focos(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"focos_ecogenicos": ["ninguno", "macrocalcificaciones"]})

    assert respuesta.status_code == 422
    assert "«ninguno» no puede combinarse" in respuesta.json()["error"]["message"]


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("sexo", "otro"),
        ("composicion_nodulo", "irregular"),
        ("ecogenicidad", "brillante"),
        ("forma_nodulo", "redonda"),
        ("margenes_nodulo", "difusos"),
        ("resultado_histopatologico", "dudoso"),
        ("estado_malignidad", "sospechoso"),
    ],
)
def test_las_categorias_cerradas_rechazan_valores_fuera_de_lista(
    client: TestClient, mundo, campo: str, valor: str
) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {campo: valor})

    assert respuesta.status_code == 422
    assert f"«{valor}» no es válido" in respuesta.json()["error"]["message"]


def test_el_sexo_se_normaliza(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"sexo": "F"})

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["sexo"] == "femenino"


def test_el_estado_maligno_exige_referencia_diagnostica(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"estado_malignidad": "maligno"})

    assert respuesta.status_code == 422
    assert "Bethesda V o VI" in respuesta.json()["error"]["message"]


def test_el_estado_benigno_se_permite_con_bethesda_ii(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(client, caso_id, {"bethesda": "II", "estado_malignidad": "benigno"})

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["estado_malignidad"] == "benigno"


def test_las_referencias_contradictorias_dan_422(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = _guardar(
        client,
        caso_id,
        {"bethesda": "II", "resultado_histopatologico": "maligno"},
    )

    assert respuesta.status_code == 422
    assert "se contradicen" in respuesta.json()["error"]["message"]


def test_la_version_conserva_listas_y_booleanos(client: TestClient, mundo, db_session) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    assert _guardar(client, caso_id, COMBINACION_COMPLETA).status_code == 200

    historial = client.get(f"/casos/{caso_id}/ficha/historial")

    assert historial.status_code == 200, historial.text
    version = historial.json()["items"][0]
    assert version["despues"]["focos_ecogenicos"] == "macrocalcificaciones"
    assert version["despues"]["antecedente_familiar_cancer_tiroideo"] == "Sí"
    assert version["despues"]["tirads_puntaje"] == "7"
    assert version["despues"]["sexo"] == "femenino"
    assert db_session.query(FichaVersion).filter_by(caso_id=caso_id).count() == 1


def test_la_actualizacion_parcial_conserva_las_variables(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    assert _guardar(client, caso_id, {"sexo": "intersexual"}).status_code == 200

    respuesta = _guardar(client, caso_id, {"tsh": "1.900"})

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ficha"]["sexo"] == "intersexual"
    assert respuesta.json()["ficha"]["tsh"] == "1.900"


def test_sin_ficha_registrada_la_lectura_devuelve_ficha_nula(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)

    respuesta = client.get(f"/casos/{caso_id}/ficha")

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["registrada"] is False
    assert respuesta.json()["ficha"] is None
