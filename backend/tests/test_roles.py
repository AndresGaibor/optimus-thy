"""Pruebas de la matriz de roles y permisos (HU-011) y de su bitácora."""

from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.auditoria import Auditoria
from app.models.instituciones import Institucion
from app.models.usuarios import Permiso, Rol, RolPermiso, Usuario, UsuarioRol
from app.security.passwords import hash_password
from app.security.permisos import (
    PERMISOS,
    PERMISOS_ASIGNABLES_POR_ROL,
    PERMISOS_POR_ROL,
    ROLES_BASE,
    asegurar_catalogo,
)

CLAVE_ADMIN = "adminpass123"
CORREO_ADMIN = "admin@hospital.test"


def _skip_if_no_db() -> None:
    if not os.environ.get("TEST_DATABASE_URL"):
        pytest.skip("TEST_DATABASE_URL no definida")


def test_la_matriz_por_defecto_solo_usa_permisos_del_catalogo() -> None:
    for codigos in PERMISOS_POR_ROL.values():
        assert set(codigos) <= set(PERMISOS)


def test_existen_los_tres_roles_base_con_matriz() -> None:
    assert set(ROLES_BASE) == {"admin", "doctor", "researcher"}
    assert set(PERMISOS_POR_ROL) == set(ROLES_BASE)


def test_el_administrador_no_tiene_permisos_clinicos() -> None:
    """Con solo el rol administrador no se ven datos clínicos (HU-012)."""
    clinicos = {
        codigo
        for codigo in PERMISOS
        if codigo.split(".", 1)[0]
        in {"paciente", "ficha", "documento", "imagen", "inferencia", "reporte"}
    }

    assert not (set(PERMISOS_POR_ROL["admin"]) & clinicos)


def test_el_medico_no_administra_roles_ni_usuarios() -> None:
    prohibidos = {"usuario.gestionar", "rol.gestionar", "ajustes.gestionar"}

    assert not (set(PERMISOS_POR_ROL["doctor"]) & prohibidos)


def test_los_dominios_contienen_la_matriz_por_defecto_y_solo_el_catalogo() -> None:
    for rol, codigos in PERMISOS_POR_ROL.items():
        assert set(codigos) <= set(PERMISOS_ASIGNABLES_POR_ROL[rol])
    for rol, codigos in PERMISOS_ASIGNABLES_POR_ROL.items():
        assert set(codigos) <= set(PERMISOS), rol


def _admin_logueado(db: Session, client: TestClient) -> tuple[Rol, Institucion]:
    """Siembra el catálogo, crea un administrador y abre su sesión."""
    asegurar_catalogo(db)
    db.commit()

    institucion = Institucion(nombre="Hospital Central", codigo="hosp_central")
    db.add(institucion)
    db.commit()

    rol_admin = db.query(Rol).filter(Rol.nombre == "admin").one()
    admin = Usuario(
        institucion_id=institucion.id,
        email=CORREO_ADMIN,
        password_hash=hash_password(CORREO_ADMIN, CLAVE_ADMIN),
        nombre="Admin",
        activo=True,
    )
    db.add(admin)
    db.commit()
    db.add(UsuarioRol(usuario_id=admin.id, rol_id=rol_admin.id))
    db.commit()

    login = client.post("/auth/login", json={"correo": CORREO_ADMIN, "password": CLAVE_ADMIN})
    assert login.status_code == 200
    return rol_admin, institucion


def test_la_matriz_muestra_roles_permisos_y_asignaciones(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)

    respuesta = client.get("/roles")

    assert respuesta.status_code == 200
    datos = respuesta.json()
    assert {rol["nombre"] for rol in datos["roles"]} == {"doctor", "researcher"}
    assert {permiso["codigo"] for permiso in datos["permisos"]} == set(PERMISOS)
    doctor = next(rol for rol in datos["roles"] if rol["nombre"] == "doctor")
    assert doctor["permisos"] == sorted(PERMISOS_POR_ROL["doctor"])
    assert doctor["asignables"] == list(PERMISOS_ASIGNABLES_POR_ROL["doctor"])


def _codigos_rol(db_session: Session, rol_id: object) -> set[str]:
    """Códigos de permiso que el rol tiene en la base."""
    return {
        codigo
        for (codigo,) in db_session.query(Permiso.codigo)
        .join(RolPermiso, RolPermiso.permiso_id == Permiso.id)
        .filter(RolPermiso.rol_id == rol_id)
        .all()
    }


def test_el_admin_guarda_dos_roles_en_una_sola_llamada_y_queda_en_la_bitacora(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    doctor = db_session.query(Rol).filter(Rol.nombre == "doctor").one()

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {
                str(investigador.id): ["inferencia.leer", "investigacion.leer"],
                str(doctor.id): ["ficha.leer", "paciente.leer"],
            },
            "esperado": {
                str(investigador.id): list(PERMISOS_POR_ROL["researcher"]),
                str(doctor.id): list(PERMISOS_POR_ROL["doctor"]),
            },
        },
    )

    assert respuesta.status_code == 200
    datos = respuesta.json()
    assert {rol["nombre"] for rol in datos["roles"]} == {"doctor", "researcher"}
    siguiente = next(rol for rol in datos["roles"] if rol["nombre"] == "researcher")
    assert siguiente["permisos"] == ["inferencia.leer", "investigacion.leer"]

    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == {
        "inferencia.leer",
        "investigacion.leer",
    }
    assert _codigos_rol(db_session, doctor.id) == {"ficha.leer", "paciente.leer"}

    eventos = (
        db_session.query(Auditoria)
        .filter(Auditoria.accion == "ADMIN.PERMISSION_CHANGE")
        .order_by(Auditoria.id.asc())
        .all()
    )
    assert len(eventos) == 2
    assert {evento.entidad_id for evento in eventos} == {
        str(investigador.id),
        str(doctor.id),
    }
    for evento in eventos:
        assert evento.entidad == "ROLE"
    assert {evento.entidad_id: evento.detalles["resource_count"] for evento in eventos} == {
        str(investigador.id): 2,
        str(doctor.id): 2,
    }


def test_un_permiso_desconocido_no_cambia_nada(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.leer", "permiso.inventado"]},
            "esperado": {str(investigador.id): list(PERMISOS_POR_ROL["researcher"])},
        },
    )

    assert respuesta.status_code == 422
    assert respuesta.json()["error"]["code"] == "unprocessable_entity"
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == set(PERMISOS_POR_ROL["researcher"])


def test_el_rol_administrador_no_se_edita(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    rol_admin, _ = _admin_logueado(db_session, client)

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(rol_admin.id): ["rol.gestionar", "usuario.gestionar"]},
            "esperado": {str(rol_admin.id): list(PERMISOS_POR_ROL["admin"])},
        },
    )

    assert respuesta.status_code == 422
    assert respuesta.json()["error"]["message"] == "Los permisos del rol administrador son fijos"
    db_session.expire_all()
    assert _codigos_rol(db_session, rol_admin.id) == set(PERMISOS_POR_ROL["admin"])


def test_un_permiso_fuera_del_dominio_del_rol_se_rechaza(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.leer", "usuario.gestionar"]},
            "esperado": {str(investigador.id): list(PERMISOS_POR_ROL["researcher"])},
        },
    )

    assert respuesta.status_code == 422
    assert "usuario.gestionar" in respuesta.json()["error"]["message"]
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == set(PERMISOS_POR_ROL["researcher"])


def test_un_rol_inexistente_devuelve_422(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    fantasma = "00000000-0000-0000-0000-000000000000"

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {fantasma: ["investigacion.leer"]},
            "esperado": {fantasma: []},
        },
    )

    assert respuesta.status_code == 422
    assert respuesta.json()["error"]["code"] == "unprocessable_entity"


def test_el_medico_no_puede_editar_la_matriz(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    asegurar_catalogo(db_session)
    institucion = Institucion(nombre="Hospital Norte", codigo="hosp_norte")
    db_session.add(institucion)
    db_session.commit()
    rol_doctor = db_session.query(Rol).filter(Rol.nombre == "doctor").one()
    doctor = Usuario(
        institucion_id=institucion.id,
        email="doctor@hospital.test",
        password_hash=hash_password("doctor@hospital.test", "docpass123"),
        nombre="Doctor",
        activo=True,
    )
    db_session.add(doctor)
    db_session.commit()
    db_session.add(UsuarioRol(usuario_id=doctor.id, rol_id=rol_doctor.id))
    db_session.commit()
    client.post("/auth/login", json={"correo": "doctor@hospital.test", "password": "docpass123"})

    assert client.get("/roles").status_code == 403
    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(rol_doctor.id): ["ficha.leer"]},
            "esperado": {str(rol_doctor.id): list(PERMISOS_POR_ROL["doctor"])},
        },
    )
    assert respuesta.status_code == 403


def test_guardar_dos_roles_a_la_vez_cambia_solo_esos(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    doctor = db_session.query(Rol).filter(Rol.nombre == "doctor").one()

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {
                str(investigador.id): ["investigacion.leer"],
                str(doctor.id): ["ficha.leer"],
            },
            "esperado": {
                str(investigador.id): list(PERMISOS_POR_ROL["researcher"]),
                str(doctor.id): list(PERMISOS_POR_ROL["doctor"]),
            },
        },
    )

    assert respuesta.status_code == 200
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == {"investigacion.leer"}
    assert _codigos_rol(db_session, doctor.id) == {"ficha.leer"}


def test_si_la_matriz_cambio_responde_409_y_no_guarda(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    esperado = list(PERMISOS_POR_ROL["researcher"])

    # Otro administrador guarda antes que este cliente.
    primero = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.leer"]},
            "esperado": {str(investigador.id): esperado},
        },
    )
    assert primero.status_code == 200

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.exportar"]},
            "esperado": {str(investigador.id): esperado},
        },
    )

    assert respuesta.status_code == 409
    assert respuesta.json()["error"]["code"] == "conflict"
    assert (
        respuesta.json()["error"]["message"]
        == "La matriz cambió mientras editabas; recarga para ver el estado actual."
    )
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == {"investigacion.leer"}


def test_un_409_no_cambia_ningun_rol(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    doctor = db_session.query(Rol).filter(Rol.nombre == "doctor").one()

    primero = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.leer"]},
            "esperado": {str(investigador.id): list(PERMISOS_POR_ROL["researcher"])},
        },
    )
    assert primero.status_code == 200

    # Este cliente aún cree que el investigador tiene su matriz por defecto.
    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {str(investigador.id): ["investigacion.exportar"]},
            "esperado": {str(investigador.id): list(PERMISOS_POR_ROL["researcher"])},
        },
    )

    assert respuesta.status_code == 409
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == {"investigacion.leer"}
    assert _codigos_rol(db_session, doctor.id) == set(PERMISOS_POR_ROL["doctor"])


def test_un_422_no_cambia_ningun_rol(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    doctor = db_session.query(Rol).filter(Rol.nombre == "doctor").one()

    respuesta = client.put(
        "/roles/permisos",
        json={
            "estado": {
                str(investigador.id): ["investigacion.leer"],
                str(doctor.id): ["ficha.leer", "usuario.gestionar"],
            },
            "esperado": {
                str(investigador.id): list(PERMISOS_POR_ROL["researcher"]),
                str(doctor.id): list(PERMISOS_POR_ROL["doctor"]),
            },
        },
    )

    assert respuesta.status_code == 422
    db_session.expire_all()
    assert _codigos_rol(db_session, investigador.id) == set(PERMISOS_POR_ROL["researcher"])
    assert _codigos_rol(db_session, doctor.id) == set(PERMISOS_POR_ROL["doctor"])


def test_una_matriz_vacia_se_rechaza(db_session: Session, client: TestClient) -> None:
    _skip_if_no_db()
    _admin_logueado(db_session, client)

    respuesta = client.put("/roles/permisos", json={"estado": {}, "esperado": {}})

    assert respuesta.status_code == 422
    assert respuesta.json()["error"]["code"] == "unprocessable_entity"


def test_asegurar_catalogo_no_revierte_la_matriz_editada(db_session: Session) -> None:
    _skip_if_no_db()
    asegurar_catalogo(db_session)
    db_session.commit()
    investigador = db_session.query(Rol).filter(Rol.nombre == "researcher").one()
    db_session.query(RolPermiso).filter(RolPermiso.rol_id == investigador.id).delete()
    db_session.commit()

    asegurar_catalogo(db_session)
    db_session.commit()

    assert db_session.query(RolPermiso).filter(RolPermiso.rol_id == investigador.id).count() == 0


def test_el_alta_de_usuario_y_el_cambio_de_roles_quedan_en_la_bitacora(
    db_session: Session, client: TestClient
) -> None:
    _skip_if_no_db()
    _, institucion = _admin_logueado(db_session, client)

    alta = client.post(
        "/usuarios",
        json={
            "correo": "nuevo@hospital.test",
            "nombre": "Nuevo",
            "institucion_id": str(institucion.id),
            "roles": ["doctor"],
            "password": "temporal12345",
        },
    )
    assert alta.status_code == 201
    usuario_id = alta.json()["id"]

    cambio = client.put(f"/usuarios/{usuario_id}/roles", json={"roles": ["doctor", "researcher"]})
    assert cambio.status_code == 200
    assert cambio.json()["roles"] == ["doctor", "researcher"]

    db_session.expire_all()
    eventos = (
        db_session.query(Auditoria)
        .filter(Auditoria.entidad == "USER", Auditoria.entidad_id == usuario_id)
        .order_by(Auditoria.id.asc())
        .all()
    )
    assert [evento.accion for evento in eventos] == [
        "ADMIN.USER_CREATE",
        "ADMIN.USER_ROLE_CHANGE",
    ]
    assert eventos[0].detalles == {
        "role_code": "admin",
        "created_fields": "email+nombre+roles",
        "to_code": "doctor",
    }
    assert eventos[1].detalles == {
        "resource_count": 2,
        "role_code": "admin",
        "from_code": "doctor",
        "to_code": "doctor+researcher",
    }


def test_asegurar_catalogo_es_idempotente(db_session: Session) -> None:
    _skip_if_no_db()
    asegurar_catalogo(db_session)
    db_session.commit()
    conteo_permisos = db_session.query(Permiso).count()
    conteo_roles = db_session.query(Rol).count()
    conteo_matriz = db_session.query(RolPermiso).count()

    asegurar_catalogo(db_session)
    db_session.commit()

    assert db_session.query(Permiso).count() == conteo_permisos
    assert db_session.query(Rol).count() == conteo_roles
    assert db_session.query(RolPermiso).count() == conteo_matriz
