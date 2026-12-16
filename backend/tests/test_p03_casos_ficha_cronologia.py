"""P03: idempotencia de casos, versión de ficha y cronología con ID estable."""

# ruff: noqa: F811
from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from test_decisiones import PACIENTE, _caso, _entrar, mundo  # noqa: F401

from app.models.auditoria import Auditoria
from app.models.fichas import Caso, FichaVersion
from app.models.imagenes import Imagen


def _paciente(client: TestClient) -> str:
    respuesta = client.post("/pacientes", json={**PACIENTE, "documento": "0609998887"})
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()["id"]


def test_crear_caso_con_misma_clave_es_idempotente(client: TestClient, mundo, db_session) -> None:
    _entrar(client, mundo["medico"])
    paciente_id = _paciente(client)
    clave = "intento-0001-abcdef"

    primero = client.post(f"/pacientes/{paciente_id}/casos", json={"clave_idempotencia": clave})
    segundo = client.post(f"/pacientes/{paciente_id}/casos", json={"clave_idempotencia": clave})

    assert primero.status_code == 201, primero.text
    assert segundo.status_code == 201, segundo.text
    assert primero.json()["id"] == segundo.json()["id"]
    assert db_session.query(Caso).filter_by(paciente_id=paciente_id).count() == 1
    acciones = [
        accion
        for (accion,) in db_session.query(Auditoria.accion)
        .filter(Auditoria.accion == "PATIENTS.CASE_CREATE")
        .all()
    ]
    assert len(acciones) == 1


def test_claves_distintas_crean_casos_distintos(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    paciente_id = _paciente(client)

    primero = client.post(
        f"/pacientes/{paciente_id}/casos", json={"clave_idempotencia": "intento-0001"}
    )
    segundo = client.post(
        f"/pacientes/{paciente_id}/casos", json={"clave_idempotencia": "intento-0002"}
    )

    assert primero.status_code == segundo.status_code == 201
    assert primero.json()["id"] != segundo.json()["id"]


def test_sin_clave_conserva_creacion_normal(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    paciente_id = _paciente(client)
    assert client.post(f"/pacientes/{paciente_id}/casos").status_code == 201
    assert client.post(f"/pacientes/{paciente_id}/casos", json={}).status_code == 201


def test_clave_invalida_se_rechaza(client: TestClient, mundo) -> None:
    _entrar(client, mundo["medico"])
    paciente_id = _paciente(client)
    assert (
        client.post(f"/pacientes/{paciente_id}/casos", json={"clave_idempotencia": "x"}).status_code
        == 422
    )


def test_detalle_ordena_casos_recientes_primero(client: TestClient, mundo, db_session) -> None:
    _entrar(client, mundo["medico"])
    paciente_id = _paciente(client)
    viejo = client.post(f"/pacientes/{paciente_id}/casos").json()
    nuevo = client.post(f"/pacientes/{paciente_id}/casos").json()
    fila_vieja = db_session.query(Caso).filter_by(id=viejo["id"]).one()
    fila_nueva = db_session.query(Caso).filter_by(id=nuevo["id"]).one()
    fila_vieja.creado_en = datetime.now(UTC) - timedelta(days=2)
    fila_nueva.creado_en = datetime.now(UTC)
    db_session.commit()

    detalle = client.get(f"/pacientes/{paciente_id}").json()

    assert [caso["id"] for caso in detalle["casos"]] == [nuevo["id"], viejo["id"]]


def test_ficha_expone_version_actual_y_rechaza_version_obsoleta(
    client: TestClient, mundo, db_session
) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    inicial = client.get(f"/casos/{caso_id}/ficha")
    assert inicial.status_code == 200
    assert inicial.json()["version_actual"] == 0

    primera = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "2.1", "version_esperada": 0})
    assert primera.status_code == 200, primera.text
    assert primera.json()["version_actual"] == 1

    obsoleta = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "3.0", "version_esperada": 0})
    assert obsoleta.status_code == 409
    assert obsoleta.json()["error"]["code"] == "version_conflict"
    assert db_session.query(FichaVersion).filter_by(caso_id=caso_id).count() == 1
    assert client.get(f"/casos/{caso_id}/ficha").json()["ficha"]["tsh"] == "2.100"

    no_op = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "2.100", "version_esperada": 1})
    assert no_op.status_code == 200
    assert no_op.json()["version_actual"] == 1
    assert db_session.query(FichaVersion).filter_by(caso_id=caso_id).count() == 1


def test_ficha_concurrente_con_misma_base_solo_guarda_una(
    client: TestClient, mundo, db_session
) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    inicial = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "2.1", "version_esperada": 0})
    assert inicial.status_code == 200
    # Dos editores leyeron versión 1; el primero guarda y el segundo no sobrescribe.
    primero = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "2.2", "version_esperada": 1})
    segundo = client.patch(f"/casos/{caso_id}/ficha", json={"tsh": "2.9", "version_esperada": 1})
    assert primero.status_code == 200
    assert segundo.status_code == 409
    assert segundo.json()["error"]["code"] == "version_conflict"
    assert db_session.query(FichaVersion).filter_by(caso_id=caso_id).count() == 2


def test_cronologia_id_estable_y_eventos_distintos_conservados(
    client: TestClient, mundo, db_session
) -> None:
    _entrar(client, mundo["medico"])
    caso_id = _caso(client)
    momento = datetime.now(UTC)
    primera = Imagen(
        caso_id=caso_id,
        ruta_s3="s3://synthetic/primera",
        hash_sha256="a" * 64,
        creado_en=momento,
    )
    segunda = Imagen(
        caso_id=caso_id,
        ruta_s3="s3://synthetic/segunda",
        hash_sha256="b" * 64,
        creado_en=momento,
    )
    db_session.add_all([primera, segunda])
    db_session.commit()

    respuesta = client.get(f"/casos/{caso_id}/cronologia")
    assert respuesta.status_code == 200, respuesta.text
    items = respuesta.json()["items"]
    imagenes = [item for item in items if item["tipo"] == "imagen"]
    assert len(imagenes) == 2
    assert {item["id"] for item in imagenes} == {
        f"imagen:{primera.id}",
        f"imagen:{segunda.id}",
    }
    assert all(item["recurso"]["tipo"] == "imagen" for item in imagenes)
    assert all(isinstance(item["id"], str) and item["id"] for item in items)
