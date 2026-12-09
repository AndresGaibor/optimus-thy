"""Agregados de acuerdo entre la inferencia y la decisión médica."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.models.imagenes import DecisionMedica, Imagen, Inferencia, ModeloIA, Nodulo
from app.models.instituciones import Institucion
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"
PACIENTE = {
    "nombres": "Ana María",
    "apellidos": "Pérez Quishpe",
    "documento": "0601234567",
    "fecha_nacimiento": "1980-05-17",
}


def _usuario(db, institucion, correo: str, rol: Rol) -> Usuario:
    usuario = Usuario(
        email=correo,
        nombre=correo,
        institucion_id=institucion.id,
        activo=True,
        password_hash=hash_password(correo, CLAVE),
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    db.add(UsuarioRol(usuario_id=usuario.id, rol_id=rol.id))
    db.commit()
    return usuario


@pytest.fixture()
def mundo(db_session):
    espoch = Institucion(nombre="ESPOCH", codigo="ESPOCH")
    solca = Institucion(nombre="SOLCA", codigo="SOLCA")
    db_session.add_all([espoch, solca])
    db_session.commit()
    investigador = Rol(nombre="researcher", descripcion="investigador")
    doctor = Rol(nombre="doctor", descripcion="doctor")
    db_session.add_all([investigador, doctor])
    db_session.commit()
    return {
        "investigador": _usuario(db_session, espoch, "investiga@t.com", investigador),
        "medico": _usuario(db_session, espoch, "medico@t.com", doctor),
        "medico_solca": _usuario(db_session, solca, "solca@t.com", doctor),
    }


def _entrar(client: TestClient, correo: str) -> None:
    respuesta = client.post("/auth/login", json={"correo": correo, "password": CLAVE})
    assert respuesta.status_code == 200, respuesta.text


def _crear_caso(client: TestClient, correo: str, documento: str) -> str:
    _entrar(client, correo)
    paciente = client.post("/pacientes", json={**PACIENTE, "documento": documento})
    assert paciente.status_code == 201, paciente.text
    caso = client.post(f"/pacientes/{paciente.json()['id']}/casos")
    assert caso.status_code == 201, caso.text
    client.post("/auth/logout")
    return caso.json()["id"]


def _modelo(db, nombre: str, version: str = "1.0.0") -> ModeloIA:
    modelo = ModeloIA(
        nombre=nombre,
        version=version,
        hash_pesos=uuid.uuid4().hex * 2,
        activo=False,
    )
    db.add(modelo)
    db.commit()
    db.refresh(modelo)
    return modelo


def _inferencia(
    db,
    caso_id: str,
    modelo: ModeloIA,
    *,
    resultado: str = "benigno",
    confianza: float | None = 0.87,
    creado_en: datetime | None = None,
    decision: str | None = None,
    resultado_corregido: str | None = None,
    autor_id: uuid.UUID,
    probabilidades_maligno: list[float | None] | None = None,
) -> Inferencia:
    imagen = Imagen(
        caso_id=uuid.UUID(caso_id),
        ruta_s3=f"casos/x/imagenes/{uuid.uuid4().hex}.png",
        hash_sha256=uuid.uuid4().hex * 2,
    )
    db.add(imagen)
    db.commit()
    inferencia = Inferencia(
        imagen_id=imagen.id,
        modelo_ia_id=modelo.id,
        resultado=resultado,
        confianza=confianza,
        creado_en=creado_en or datetime.now(UTC),
    )
    db.add(inferencia)
    db.commit()
    db.refresh(inferencia)

    if probabilidades_maligno is None:
        if resultado in ("benigno", "maligno") and confianza is not None:
            probabilidad = confianza if resultado == "maligno" else 1.0 - confianza
            probabilidades_maligno = [probabilidad]
        else:
            probabilidades_maligno = []
    for indice, probabilidad in enumerate(probabilidades_maligno, start=1):
        db.add(
            Nodulo(
                inferencia_id=inferencia.id,
                indice=indice,
                clase=resultado if resultado != "sin_nodulo" else None,
                probabilidad_benigno=None if probabilidad is None else round(1.0 - probabilidad, 6),
                probabilidad_maligno=None if probabilidad is None else round(probabilidad, 6),
            )
        )
    db.commit()

    if decision is not None:
        db.add(
            DecisionMedica(
                inferencia_id=inferencia.id,
                usuario_id=autor_id,
                decision=decision,
                resultado_corregido=resultado_corregido,
            )
        )
        db.commit()
    return inferencia


def _consultar(client: TestClient, params: dict[str, Any] | None = None):
    return client.get("/investigacion/metricas", params=params or {})


def test_agrega_acuerdo_pendientes_y_desglose_por_resultado(client, mundo, db_session) -> None:
    caso_id = _crear_caso(client, mundo["medico"].email, "0601234567")
    modelo = _modelo(db_session, "Swin")
    modelo_vacio = _modelo(db_session, "ConvNeXt")
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="benigno",
        decision="acepta",
        autor_id=mundo["medico"].id,
    )
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="maligno",
        decision="corrige",
        autor_id=mundo["medico"].id,
    )
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="sin_nodulo",
        decision="descarta",
        autor_id=mundo["medico"].id,
    )
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="benigno",
        autor_id=mundo["medico"].id,
    )
    _entrar(client, mundo["investigador"].email)

    respuesta = _consultar(client)

    assert respuesta.status_code == 200, respuesta.text
    por_id = {fila["modelo"]["id"]: fila for fila in respuesta.json()}
    agregado = por_id[str(modelo.id)]
    assert agregado["modelo"] == {
        "id": str(modelo.id),
        "nombre": "Swin",
        "version": "1.0.0",
        "hash_pesos": modelo.hash_pesos,
    }
    assert agregado["total"] == 4
    assert agregado["acepta"] == 1
    assert agregado["corrige"] == 1
    assert agregado["descarta"] == 1
    assert agregado["pendiente"] == 1
    assert agregado["acuerdo"] == 0.25
    por_resultado = {fila["resultado"]: fila for fila in agregado["por_resultado"]}
    assert por_resultado["benigno"] == {
        "resultado": "benigno",
        "total": 2,
        "acepta": 1,
        "corrige": 0,
        "descarta": 0,
        "pendiente": 1,
    }
    assert por_resultado["maligno"]["corrige"] == 1
    assert por_resultado["sin_nodulo"]["descarta"] == 1
    assert por_id[str(modelo_vacio.id)]["total"] == 0
    assert por_id[str(modelo_vacio.id)]["acuerdo"] is None


def test_filtra_por_fecha_y_modelo(client, mundo, db_session) -> None:
    caso_id = _crear_caso(client, mundo["medico"].email, "0601234567")
    modelo = _modelo(db_session, "Swin")
    otro_modelo = _modelo(db_session, "ConvNeXt")
    _inferencia(
        db_session,
        caso_id,
        modelo,
        creado_en=datetime(2026, 1, 10, 12, tzinfo=UTC),
        decision="acepta",
        autor_id=mundo["medico"].id,
    )
    _inferencia(
        db_session,
        caso_id,
        modelo,
        creado_en=datetime(2026, 2, 10, 12, tzinfo=UTC),
        autor_id=mundo["medico"].id,
    )
    _inferencia(
        db_session,
        caso_id,
        otro_modelo,
        creado_en=datetime(2026, 1, 20, 12, tzinfo=UTC),
        autor_id=mundo["medico"].id,
    )
    _entrar(client, mundo["investigador"].email)

    respuesta = _consultar(
        client,
        {"desde": "2026-01-01", "hasta": "2026-01-31", "modelo": str(modelo.id)},
    )

    assert respuesta.status_code == 200, respuesta.text
    filas = respuesta.json()
    assert len(filas) == 1
    assert filas[0]["modelo"]["id"] == str(modelo.id)
    assert filas[0]["total"] == 1
    assert filas[0]["acepta"] == 1


def test_aisla_las_inferencias_por_institucion(client, mundo, db_session) -> None:
    caso_ajeno = _crear_caso(client, mundo["medico_solca"].email, "0601234568")
    modelo = _modelo(db_session, "Swin")
    _inferencia(
        db_session,
        caso_ajeno,
        modelo,
        decision="acepta",
        autor_id=mundo["medico_solca"].id,
    )
    _entrar(client, mundo["investigador"].email)

    respuesta = _consultar(client)

    assert respuesta.status_code == 200
    fila = next(item for item in respuesta.json() if item["modelo"]["id"] == str(modelo.id))
    assert fila["total"] == 0
    assert fila["acuerdo"] is None


def test_exige_permiso_de_investigacion(client, mundo) -> None:
    _entrar(client, mundo["medico"].email)

    respuesta = _consultar(client)

    assert respuesta.status_code == 403
    assert respuesta.json()["error"]["code"] == "forbidden"


def test_curva_roc_y_distribucion_salen_de_las_decisiones(client, mundo, db_session) -> None:
    caso_id = _crear_caso(client, mundo["medico"].email, "0601234567")
    modelo = _modelo(db_session, "Swin")
    casos = (
        ("maligno", 0.9, "acepta", None),
        ("benigno", 0.8, "acepta", None),
        ("maligno", 0.6, "corrige", "benigno"),
        ("benigno", 0.7, "corrige", "maligno"),
        ("sin_nodulo", 0.5, "acepta", None),
    )
    for resultado, confianza, decision, corregido in casos:
        _inferencia(
            db_session,
            caso_id,
            modelo,
            resultado=resultado,
            confianza=confianza,
            decision=decision,
            resultado_corregido=corregido,
            autor_id=mundo["medico"].id,
        )
    _entrar(client, mundo["investigador"].email)

    respuesta = _consultar(client)

    assert respuesta.status_code == 200, respuesta.text
    fila = next(item for item in respuesta.json() if item["modelo"]["id"] == str(modelo.id))
    assert fila["roc"] == {"auc": None, "puntos": []}
    assert "referencia diagnóstica independiente" in fila["roc_motivo"]
    assert fila["muestra"] == {
        "unidad": "inferencia",
        "total": 4,
        "positivos": 2,
        "negativos": 2,
        "excluidos": 0,
        "referencia": "decision_medica",
    }
    bins = {bin["rango"]: bin for bin in fila["distribucion"]}
    assert bins["0.2-0.4"] == {"rango": "0.2-0.4", "negativos": 1, "positivos": 1}
    assert bins["0.6-0.8"] == {"rango": "0.6-0.8", "negativos": 1, "positivos": 0}
    assert bins["0.8-1.0"] == {"rango": "0.8-1.0", "negativos": 0, "positivos": 1}
    assert sum(bin["negativos"] + bin["positivos"] for bin in fila["distribucion"]) == 4


def test_sin_referencia_no_hay_roc(client, mundo, db_session) -> None:
    caso_id = _crear_caso(client, mundo["medico"].email, "0601234567")
    modelo = _modelo(db_session, "Swin")
    _inferencia(db_session, caso_id, modelo, autor_id=mundo["medico"].id)
    _entrar(client, mundo["investigador"].email)

    fila = next(
        item for item in _consultar(client).json() if item["modelo"]["id"] == str(modelo.id)
    )

    assert fila["roc"] == {"auc": None, "puntos": []}
    assert fila["muestra"]["excluidos"] == 1
    assert all(bin["negativos"] == 0 and bin["positivos"] == 0 for bin in fila["distribucion"])


def test_modelos_investigables_solo_de_la_institucion(client, mundo, db_session) -> None:
    caso_propio = _crear_caso(client, mundo["medico"].email, "0601234567")
    caso_ajeno = _crear_caso(client, mundo["medico_solca"].email, "0601234568")
    propio = _modelo(db_session, "Swin")
    ajeno = _modelo(db_session, "ConvNeXt")
    _inferencia(db_session, caso_propio, propio, autor_id=mundo["medico"].id)
    _inferencia(db_session, caso_ajeno, ajeno, autor_id=mundo["medico_solca"].id)
    _entrar(client, mundo["investigador"].email)

    respuesta = client.get("/investigacion/modelos")

    assert respuesta.status_code == 200, respuesta.text
    assert [modelo["id"] for modelo in respuesta.json()] == [str(propio.id)]
    assert respuesta.json()[0]["nombre"] == "Swin"


def test_modelos_investigables_exigen_permiso(client, mundo, db_session) -> None:
    _entrar(client, mundo["medico"].email)

    respuesta = client.get("/investigacion/modelos")

    assert respuesta.status_code == 403


def test_usa_el_maximo_de_probabilidad_maligna_por_inferencia(client, mundo, db_session) -> None:
    caso_id = _crear_caso(client, mundo["medico"].email, "0601234567")
    modelo = _modelo(db_session, "Swin")
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="benigno",
        confianza=0.55,
        decision="acepta",
        autor_id=mundo["medico"].id,
        probabilidades_maligno=[0.1, 0.92],
    )
    _inferencia(
        db_session,
        caso_id,
        modelo,
        resultado="maligno",
        confianza=0.8,
        decision="acepta",
        autor_id=mundo["medico"].id,
        probabilidades_maligno=[None],
    )
    _entrar(client, mundo["investigador"].email)

    fila = next(
        item for item in _consultar(client).json() if item["modelo"]["id"] == str(modelo.id)
    )
    bins = {bin["rango"]: bin for bin in fila["distribucion"]}

    assert bins["0.8-1.0"] == {"rango": "0.8-1.0", "negativos": 1, "positivos": 0}
    assert fila["muestra"] == {
        "unidad": "inferencia",
        "total": 2,
        "positivos": 0,
        "negativos": 1,
        "excluidos": 1,
        "referencia": "decision_medica",
    }
