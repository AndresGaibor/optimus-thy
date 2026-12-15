"""Contrato de correlación e idempotencia de trabajos de inferencia."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app.models.consentimientos import Consentimiento
from app.models.fichas import Caso
from app.models.imagenes import Imagen
from app.models.instituciones import Institucion
from app.models.trabajos import Trabajo
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"
PACIENTE = {
    "nombres": "Ana María",
    "apellidos": "Pérez Quishpe",
    "documento": "0601234567",
    "fecha_nacimiento": "1980-05-17",
}


@pytest.fixture()
def mundo(db_session):
    espoch = Institucion(nombre="ESPOCH", codigo="ESPOCH")
    otra = Institucion(nombre="SOLCA", codigo="SOLCA")
    db_session.add_all([espoch, otra])
    db_session.commit()
    doctor = Rol(nombre="doctor", descripcion="doctor")
    db_session.add(doctor)
    db_session.commit()
    usuario = Usuario(
        email="medico@t.com",
        nombre="medico@t.com",
        institucion_id=espoch.id,
        activo=True,
        password_hash=hash_password("medico@t.com", CLAVE),
    )
    db_session.add(usuario)
    db_session.commit()
    db_session.add(UsuarioRol(usuario_id=usuario.id, rol_id=doctor.id))
    db_session.commit()
    return {"medico": "medico@t.com", "otra": otra}


def _imagen_consentida(client: TestClient, db_session, correo: str) -> tuple[Imagen, Caso]:
    assert client.post("/auth/login", json={"correo": correo, "password": CLAVE}).status_code == 200
    paciente = client.post("/pacientes", json=PACIENTE)
    assert paciente.status_code == 201, paciente.text
    caso = client.post(f"/pacientes/{paciente.json()['id']}/casos")
    assert caso.status_code == 201, caso.text
    caso_id = caso.json()["id"]
    db_session.add(
        Consentimiento(
            caso_id=uuid.UUID(caso_id), base_legal="atencion_de_salud", version_texto="v1"
        )
    )
    imagen = Imagen(
        caso_id=uuid.UUID(caso_id),
        ruta_s3="casos/prueba/imagenes/eco.png",
        hash_sha256="a" * 64,
    )
    db_session.add(imagen)
    db_session.commit()
    fila_caso = db_session.get(Caso, uuid.UUID(caso_id))
    assert fila_caso is not None
    return imagen, fila_caso


def test_post_repetido_reutiliza_trabajo_y_exhibe_inferencia_nullable(
    client: TestClient, mundo, db_session
) -> None:
    imagen, _ = _imagen_consentida(client, db_session, mundo["medico"])
    cuerpo = {"tipo": "inferencia", "payload": {"imagen_id": str(imagen.id)}}

    primera = client.post("/trabajos", json=cuerpo)
    segunda = client.post("/trabajos", json=cuerpo)
    leido = client.get(f"/trabajos/{primera.json()['id']}")

    assert primera.status_code == segunda.status_code == 202
    assert primera.json()["id"] == segunda.json()["id"]
    assert primera.json()["estado"] == "en_cola"
    assert primera.json()["inferencia_id"] is None
    assert leido.status_code == 200
    assert leido.json()["inferencia_id"] is None
    assert db_session.query(Trabajo).count() == 1


def test_post_rechaza_imagen_de_otra_institucion(client: TestClient, mundo, db_session) -> None:
    imagen, caso = _imagen_consentida(client, db_session, mundo["medico"])
    caso.institucion_id = mundo["otra"].id
    db_session.commit()

    respuesta = client.post(
        "/trabajos", json={"tipo": "inferencia", "payload": {"imagen_id": str(imagen.id)}}
    )

    assert respuesta.status_code == 404
    assert respuesta.json()["error"]["code"] == "not_found"
    assert db_session.query(Trabajo).count() == 0


def test_clave_idempotente_reutiliza_trabajo_completado(
    client: TestClient, mundo, db_session
) -> None:
    imagen, _ = _imagen_consentida(client, db_session, mundo["medico"])
    cuerpo = {
        "tipo": "inferencia",
        "payload": {"imagen_id": str(imagen.id)},
        "clave_idempotencia": "encolado-00000001",
    }
    primera = client.post("/trabajos", json=cuerpo)
    assert primera.status_code == 202, primera.text
    trabajo = db_session.query(Trabajo).filter(Trabajo.id == uuid.UUID(primera.json()["id"])).one()
    trabajo.estado = "completado"
    db_session.commit()

    reintento = client.post("/trabajos", json=cuerpo)

    assert reintento.status_code == 202, reintento.text
    assert reintento.json()["id"] == primera.json()["id"]
    assert reintento.json()["estado"] == "completado"
    assert db_session.query(Trabajo).count() == 1


def test_clave_idempotente_invalida_es_422(client: TestClient, mundo, db_session) -> None:
    imagen, _ = _imagen_consentida(client, db_session, mundo["medico"])
    respuesta = client.post(
        "/trabajos",
        json={
            "tipo": "inferencia",
            "payload": {"imagen_id": str(imagen.id)},
            "clave_idempotencia": "corta",
        },
    )
    assert respuesta.status_code == 422


def test_post_rechaza_imagen_inexistente(client: TestClient, mundo, db_session) -> None:
    assert (
        client.post("/auth/login", json={"correo": mundo["medico"], "password": CLAVE}).status_code
        == 200
    )
    respuesta = client.post(
        "/trabajos",
        json={"tipo": "inferencia", "payload": {"imagen_id": str(uuid.uuid4())}},
    )
    assert respuesta.status_code == 404
    assert db_session.query(Trabajo).count() == 0
