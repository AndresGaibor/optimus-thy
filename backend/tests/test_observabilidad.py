"""Observabilidad de errores de la aplicación."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from importlib import import_module
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.instituciones import Institucion
from app.models.observabilidad import ErrorApp
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.observabilidad.service import registrar_error
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"


@pytest.fixture()
def mundo(db_session: Session) -> dict[str, Any]:
    institucion = Institucion(nombre="Institución sintética", codigo="OBS")
    db_session.add(institucion)
    db_session.flush()
    roles: dict[str, Rol] = {}
    for nombre in ("admin", "doctor"):
        rol = db_session.query(Rol).filter_by(nombre=nombre).first()
        if rol is None:
            rol = Rol(nombre=nombre, descripcion=nombre)
            db_session.add(rol)
            db_session.flush()
        roles[nombre] = rol
    usuarios: dict[str, Usuario] = {}
    for nombre, rol in (("admin", roles["admin"]), ("doctor", roles["doctor"])):
        correo = f"{nombre}.obs@test.local"
        usuario = Usuario(
            institucion_id=institucion.id,
            email=correo,
            nombre=nombre,
            password_hash=hash_password(correo, CLAVE),
        )
        db_session.add(usuario)
        db_session.flush()
        db_session.add(UsuarioRol(usuario_id=usuario.id, rol_id=rol.id))
        usuarios[nombre] = usuario
    db_session.commit()
    return {"institucion": institucion, "admin": usuarios["admin"], "doctor": usuarios["doctor"]}


def entrar(client: TestClient, correo: str) -> None:
    respuesta = client.post("/auth/login", json={"correo": correo, "password": CLAVE})
    assert respuesta.status_code == 200, respuesta.text


def test_reporte_anonimo_sanea_ruta_y_texto(client: TestClient, db_session: Session) -> None:
    identificador = "11111111-1111-1111-1111-111111111111"
    payload = {
        "mensaje": "Fallo al cargar ana@example.test 123456789",
        "tipo": "TypeError",
        "traza": "Error: token=abc123 en https://app.test/x?secret=1\n at foo.ts:1",
        "ruta": f"/pacientes/{identificador}?tab=datos",
    }

    respuesta = client.post("/observabilidad/errores", json=payload)

    assert respuesta.status_code == 201, respuesta.text
    huella = respuesta.json()["huella"]
    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.origen == "frontend"
    assert fila.huella == huella
    assert "ana@example.test" not in fila.mensaje
    assert "123456789" not in fila.mensaje
    assert fila.ruta == "/pacientes/:id"
    assert "abc123" not in (fila.traza or "")
    assert "secret=1" not in (fila.traza or "")
    assert fila.usuario_id is None

    repetida = client.post("/observabilidad/errores", json=payload)
    assert repetida.status_code == 201
    assert repetida.json()["huella"] == huella
    assert db_session.query(ErrorApp).count() == 2


def test_payload_invalido_no_guarda(client: TestClient, db_session: Session) -> None:
    respuesta = client.post(
        "/observabilidad/errores",
        json={"mensaje": "x", "ruta": "sin-barra"},
    )

    assert respuesta.status_code == 422
    assert db_session.query(ErrorApp).count() == 0


def test_reporte_autenticado_asocia_usuario_e_institucion(
    client: TestClient, db_session: Session, mundo: dict[str, Any]
) -> None:
    admin = mundo["admin"]
    institucion = mundo["institucion"]
    entrar(client, admin.email)

    respuesta = client.post(
        "/observabilidad/errores",
        json={"mensaje": "Fallo autenticado", "tipo": "Error", "ruta": "/administrador/errores"},
    )

    assert respuesta.status_code == 201
    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.usuario_id == admin.id
    assert fila.institucion_id == institucion.id
    assert fila.rol == "admin"


def test_listado_detalle_y_resolucion_requieren_permiso(
    client: TestClient, db_session: Session, mundo: dict[str, Any]
) -> None:
    admin = mundo["admin"]
    doctor = mundo["doctor"]
    entrar(client, admin.email)
    for _ in range(2):
        assert (
            client.post(
                "/observabilidad/errores",
                json={"mensaje": "Error repetido", "tipo": "RangeError", "ruta": "/medico/casos"},
            ).status_code
            == 201
        )

    listado = client.get("/observabilidad/errores")
    assert listado.status_code == 200
    datos = listado.json()
    assert datos["total"] == 1
    grupo = datos["items"][0]
    assert grupo["mensaje"] == "Error repetido"
    assert grupo["ocurrencias"] == 2
    assert grupo["resuelto"] is False
    huella = grupo["huella"]

    detalle = client.get(f"/observabilidad/errores/{huella}")
    assert detalle.status_code == 200
    assert len(detalle.json()["ultimas_ocurrencias"]) == 2

    resolucion = client.post(f"/observabilidad/errores/{huella}/resolver")
    assert resolucion.status_code == 200
    assert resolucion.json()["resueltos"] == 2
    resueltos = client.get("/observabilidad/errores", params={"resuelto": "true"})
    assert resueltos.json()["total"] == 1

    assert (
        client.post(
            "/observabilidad/errores",
            json={"mensaje": "Error repetido", "tipo": "RangeError", "ruta": "/medico/casos"},
        ).status_code
        == 201
    )
    assert client.get("/observabilidad/errores", params={"resuelto": "false"}).json()["total"] == 1

    client.post("/auth/logout")
    entrar(client, doctor.email)
    assert client.get("/observabilidad/errores").status_code == 403
    assert client.get("/observabilidad/errores", params={"origen": "frontend"}).status_code == 403


def test_errores_de_otra_institucion_no_se_listan(
    client: TestClient, db_session: Session, mundo: dict[str, Any]
) -> None:
    admin = mundo["admin"]
    otra = Institucion(nombre="Otra institución", codigo="OTRA")
    db_session.add(otra)
    db_session.flush()
    registrar_error(
        db_session,
        origen="frontend",
        mensaje="Error ajeno",
        institucion_id=otra.id,
    )
    db_session.commit()
    entrar(client, admin.email)

    listado = client.get("/observabilidad/errores")

    assert listado.status_code == 200
    assert listado.json()["total"] == 0


def test_excepcion_no_controlada_se_persiste_saneada(bare_app, db_session: Session) -> None:
    @bare_app.get("/boom-observabilidad")
    async def boom() -> None:
        raise RuntimeError("fallo con ana@example.test y 123456789")

    client = TestClient(bare_app, raise_server_exceptions=False)
    respuesta = client.get("/boom-observabilidad", headers={"X-Request-ID": "req-obs-1"})

    assert respuesta.status_code == 500
    assert respuesta.json()["error"]["code"] == "internal_error"
    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.origen == "backend"
    assert fila.tipo == "RuntimeError"
    assert fila.request_id == "req-obs-1"
    assert fila.ruta == "/boom-observabilidad"
    assert "ana@example.test" not in fila.mensaje
    assert "123456789" not in fila.mensaje
    assert "ana@example.test" not in (fila.traza or "")


def test_retencion_elimina_errores_antiguos(db_session: Session) -> None:
    retencion = import_module("app.jobs.retencion")
    ahora = datetime(2026, 12, 16, 12, tzinfo=UTC)
    antiguo = registrar_error(db_session, origen="frontend", mensaje="Error antiguo")
    reciente = registrar_error(db_session, origen="frontend", mensaje="Error reciente")
    antiguo.ocurrido_en = ahora - timedelta(days=100)
    reciente.ocurrido_en = ahora - timedelta(days=2)
    db_session.commit()
    politica = retencion.PoliticaRetencion(
        trabajos_dias=90,
        alertas_dias=365,
        purga_habilitada=True,
        errores_dias=90,
    )

    resultado = retencion.purgar(db_session, ahora, politica)
    db_session.commit()

    assert resultado["errores"] == 1
    restantes = db_session.scalars(select(ErrorApp.mensaje)).all()
    assert restantes == ["Error reciente"]
