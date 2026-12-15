"""Consulta filtrable de la bitácora (HU-020)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.models.auditoria import Auditoria
from app.models.fichas import Caso, FichaClinica, FichaVersion
from app.models.instituciones import Institucion
from app.models.pacientes import Paciente
from app.models.usuarios import Permiso, Rol, RolPermiso, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"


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
    admin = Rol(nombre="admin", descripcion="admin")
    doctor = Rol(nombre="doctor", descripcion="doctor")
    db_session.add_all([admin, doctor])
    db_session.commit()
    return {
        "institucion": espoch,
        "otra": solca,
        "admin": _usuario(db_session, espoch, "admin@t.com", admin),
        "medico": _usuario(db_session, espoch, "medico@t.com", doctor),
        "admin_solca": _usuario(db_session, solca, "admin-solca@t.com", admin),
    }


def _entrar(client: TestClient, correo: str) -> None:
    respuesta = client.post("/auth/login", json={"correo": correo, "password": CLAVE})
    assert respuesta.status_code == 200, respuesta.text


def _evento(
    db,
    mundo,
    *,
    accion: str = "PATIENTS.CASE_CREATE",
    entidad: str = "CASE",
    usuario=None,
    institucion=None,
    ocurrido_en: datetime | None = None,
    direccion_ip: str | None = None,
    user_agent: str | None = None,
    entidad_id: str | None = "00000000-0000-0000-0000-000000000001",
    detalles: dict[str, object] | None = None,
) -> Auditoria:
    fila = Auditoria(
        usuario_id=(usuario or mundo["admin"]).id,
        institucion_id=(institucion or mundo["institucion"]).id,
        accion=accion,
        entidad=entidad,
        entidad_id=entidad_id,
        ocurrido_en=ocurrido_en or datetime.now(UTC),
        direccion_ip=direccion_ip,
        user_agent=user_agent,
        detalles=detalles,
    )
    db.add(fila)
    db.commit()
    return fila


def test_admin_consulta_bitacora_de_su_institucion(client, mundo, db_session) -> None:
    _evento(db_session, mundo, accion="PATIENTS.CASE_CREATE", entidad="CASE")
    _evento(
        db_session,
        mundo,
        usuario=mundo["medico"],
        accion="INFERENCE.INFERENCE_READ",
        entidad="INFERENCE",
    )
    _evento(
        db_session,
        mundo,
        institucion=mundo["otra"],
        usuario=mundo["admin_solca"],
        accion="PATIENTS.CASE_CREATE",
    )
    _entrar(client, mundo["admin"].email)

    respuesta = client.get("/auditoria", params={"accion": "PATIENTS"})

    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    assert cuerpo["total"] == 1
    assert cuerpo["items"][0]["accion"] == "PATIENTS.CASE_CREATE"
    assert cuerpo["items"][0]["usuario_id"] == str(mundo["admin"].id)


def test_el_listado_expone_el_origen_completo(client, mundo, db_session) -> None:
    _evento(
        db_session,
        mundo,
        accion="PATIENTS.PATIENT_READ",
        entidad="PATIENT",
        direccion_ip="190.15.20.30",
        user_agent="Mozilla/5.0 (X11; Linux x86_64)",
    )
    _entrar(client, mundo["admin"].email)

    items = client.get("/auditoria").json()["items"]
    item = next(fila for fila in items if fila["accion"] == "PATIENTS.PATIENT_READ")

    assert item["direccion_ip"] == "190.15.20.30"
    assert item["user_agent"] == "Mozilla/5.0 (X11; Linux x86_64)"


def test_filtros_combinables(client, mundo, db_session) -> None:
    _evento(db_session, mundo, accion="AUTH.LOGIN_FAILED", entidad="USER")
    _evento(
        db_session,
        mundo,
        accion="AUTH.SESSION_START",
        entidad="USER",
        usuario=mundo["medico"],
        ocurrido_en=datetime(2026, 1, 15, 10, tzinfo=UTC),
    )
    _entrar(client, mundo["admin"].email)

    por_usuario = client.get("/auditoria", params={"usuario": str(mundo["medico"].id)})
    assert por_usuario.status_code == 200, por_usuario.text
    assert por_usuario.json()["total"] == 1
    assert por_usuario.json()["items"][0]["accion"] == "AUTH.SESSION_START"

    por_accion = client.get("/auditoria", params={"accion": "AUTH.LOGIN"})
    assert por_accion.json()["total"] == 1

    por_fecha = client.get("/auditoria", params={"desde": "2026-01-01", "hasta": "2026-01-31"})
    assert por_fecha.json()["total"] == 1

    por_recurso = client.get("/auditoria", params={"recurso": "CASE"})
    assert por_recurso.json()["total"] == 0


def test_filtros_fecha_se_interpretan_en_utc(client, mundo, db_session) -> None:
    evento_dentro = _evento(
        db_session,
        mundo,
        ocurrido_en=datetime(2026, 1, 1, 2, tzinfo=UTC),
    )
    _evento(db_session, mundo, ocurrido_en=datetime(2026, 1, 2, 2, tzinfo=UTC))
    _entrar(client, mundo["admin"].email)

    respuesta = client.get("/auditoria", params={"desde": "2026-01-01", "hasta": "2026-01-01"})

    assert respuesta.status_code == 200, respuesta.text
    assert [item["id"] for item in respuesta.json()["items"]] == [evento_dentro.id]


def test_paginacion(client, mundo, db_session) -> None:
    for indice in range(3):
        _evento(
            db_session,
            mundo,
            accion="INFERENCE.INFERENCE_READ",
            entidad="INFERENCE",
            ocurrido_en=datetime.now(UTC) - timedelta(minutes=indice),
        )
    _entrar(client, mundo["admin"].email)

    respuesta = client.get("/auditoria", params={"accion": "INFERENCE", "limite": 2})

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["total"] == 3
    assert len(respuesta.json()["items"]) == 2


def test_la_consulta_queda_registrada(client, mundo, db_session) -> None:
    _entrar(client, mundo["admin"].email)

    client.get("/auditoria")

    fila = db_session.query(Auditoria).filter(Auditoria.accion == "AUDIT.AUDIT_READ").one()
    assert fila.usuario_id == mundo["admin"].id


def test_rol_sin_permiso_da_403(client, mundo) -> None:
    _entrar(client, mundo["medico"].email)

    respuesta = client.get("/auditoria")

    assert respuesta.status_code == 403


def test_parametros_invalidos_dan_422(client, mundo) -> None:
    _entrar(client, mundo["admin"].email)

    usuario = client.get("/auditoria", params={"usuario": "no-es-uuid"})
    assert usuario.status_code == 422
    assert usuario.json()["error"]["code"] == "validation_error"

    fechas = client.get("/auditoria", params={"desde": "2026-02-01", "hasta": "2026-01-01"})
    assert fechas.status_code == 422

    recurso = client.get("/auditoria", params={"recurso": "INVENTADO"})
    assert recurso.status_code == 422


def test_el_listado_resuelve_el_nombre_del_recurso(client, mundo, db_session) -> None:
    rol = db_session.query(Rol).filter(Rol.nombre == "doctor").one()
    creado = _usuario(db_session, mundo["institucion"], "creado@t.com", rol)
    db_session.add_all(
        [
            Auditoria(
                usuario_id=mundo["admin"].id,
                institucion_id=mundo["institucion"].id,
                accion="ADMIN.USER_CREATE",
                entidad="USER",
                entidad_id=str(creado.id),
                ocurrido_en=datetime.now(UTC),
            ),
            Auditoria(
                usuario_id=mundo["admin"].id,
                institucion_id=mundo["institucion"].id,
                accion="PATIENTS.PATIENT_READ",
                entidad="PATIENT",
                entidad_id=str(uuid.uuid4()),
                ocurrido_en=datetime.now(UTC),
            ),
        ]
    )
    db_session.commit()
    _entrar(client, mundo["admin"].email)

    items = client.get("/auditoria").json()["items"]
    usuario = next(fila for fila in items if fila["entidad_id"] == str(creado.id))
    inexistente = next(fila for fila in items if fila["accion"] == "PATIENTS.PATIENT_READ")

    assert usuario["entidad_etiqueta"] == "creado@t.com"
    assert inexistente["entidad_etiqueta"] is None


def _paciente(db_session, mundo) -> Paciente:
    paciente = Paciente(
        institucion_id=mundo["institucion"].id,
        seudonimo=f"PAC-{uuid.uuid4().hex[:8]}",
    )
    db_session.add(paciente)
    db_session.commit()
    db_session.refresh(paciente)
    return paciente


def _ficha_con_cambio(db_session, mundo) -> tuple[Caso, FichaVersion]:
    paciente = _paciente(db_session, mundo)
    caso = Caso(
        institucion_id=mundo["institucion"].id,
        paciente_id=paciente.id,
        codigo_caso=f"CAS-{uuid.uuid4().hex[:8]}",
    )
    db_session.add(caso)
    db_session.commit()
    db_session.refresh(caso)
    ficha = FichaClinica(caso_id=caso.id)
    db_session.add(ficha)
    db_session.commit()
    db_session.refresh(ficha)
    version = FichaVersion(
        caso_id=caso.id,
        ficha_clinica_id=ficha.id,
        version=2,
        snapshot_anterior={"tsh": "1.000"},
        snapshot={"tsh": "2.500", "tirads": "TR4"},
        autor_id=mundo["medico"].id,
    )
    db_session.add(version)
    db_session.commit()
    db_session.refresh(version)
    return caso, version


def test_el_listado_resuelve_los_recursos_concretos(client, mundo, db_session) -> None:
    paciente = _paciente(db_session, mundo)
    _evento(
        db_session,
        mundo,
        accion="PATIENTS.PATIENT_READ",
        entidad="PATIENT",
        entidad_id=None,
        detalles={"resource_count": 1, "resource_ids": str(paciente.id)},
    )
    _entrar(client, mundo["admin"].email)

    items = client.get("/auditoria").json()["items"]
    lectura = next(fila for fila in items if fila["accion"] == "PATIENTS.PATIENT_READ")

    assert lectura["recursos"] == [
        {"id": str(paciente.id), "tipo": "PATIENT", "etiqueta": paciente.seudonimo}
    ]


def test_el_diff_de_ficha_exige_permiso_clinico(client, mundo, db_session) -> None:
    caso, version = _ficha_con_cambio(db_session, mundo)
    evento = _evento(
        db_session,
        mundo,
        accion="PATIENTS.RECORD_UPDATE",
        entidad="CASE",
        entidad_id=str(caso.id),
        detalles={"ficha_version_id": str(version.id), "changed_fields": "tsh+tirads"},
    )

    _entrar(client, mundo["admin"].email)
    assert client.get(f"/auditoria/{evento.id}/cambio").status_code == 403

    rol = db_session.query(Rol).filter(Rol.nombre == "doctor").one()
    permiso = db_session.query(Permiso).filter(Permiso.codigo == "auditoria.leer").one()
    db_session.add(RolPermiso(rol_id=rol.id, permiso_id=permiso.id))
    db_session.commit()

    client.cookies.clear()
    _entrar(client, mundo["medico"].email)
    respuesta = client.get(f"/auditoria/{evento.id}/cambio")
    assert respuesta.status_code == 200, respuesta.text
    cuerpo = respuesta.json()
    assert cuerpo["version"] == 2
    campos = {fila["campo"]: fila for fila in cuerpo["campos"]}
    assert campos["tsh"] == {"campo": "tsh", "antes": "1.000", "despues": "2.500"}
    assert campos["tirads"] == {"campo": "tirads", "antes": None, "despues": "TR4"}
