"""P02.1: búsqueda clínica explícita de pacientes por nombre o documento."""

from __future__ import annotations

import json
import logging
import time
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.audit.actions import AuditAction, AuditModule
from app.config import get_settings
from app.db import session_dep
from app.main import create_app
from app.models.auditoria import Auditoria
from app.models.instituciones import Institucion
from app.models.pacientes import IdentidadPaciente, Paciente
from app.models.usuarios import Permiso, Rol, RolPermiso, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"
NOMBRES = "Andrés Prueba"


@pytest.fixture(scope="module")
def hashes_usuarios_sinteticos() -> dict[str, str]:
    # Cinco identidades de prueba fijas. Reutilizar solo los hashes sintéticos
    # en memoria; cada prueba vuelve a sembrar su propia base y autentica con
    # Argon2 real. No se modifica el hasher ni la política de producción.
    correos = ("medico@t.com", "otro@t.com", "solca@t.com", "admin@t.com", "inv@t.com")
    return {correo: hash_password(correo, CLAVE) for correo in correos}


def _usuario(db, institucion, correo: str, rol: Rol, hash_sintetico: str) -> str:
    usuario = Usuario(
        email=correo,
        nombre=correo,
        institucion_id=institucion.id,
        activo=True,
        password_hash=hash_sintetico,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    db.add(UsuarioRol(usuario_id=usuario.id, rol_id=rol.id))
    db.commit()
    return correo


@pytest.fixture()
def mundo(db_session, hashes_usuarios_sinteticos):
    espoch = Institucion(nombre="ESPOCH", codigo="ESPOCH")
    solca = Institucion(nombre="SOLCA", codigo="SOLCA")
    db_session.add_all([espoch, solca])
    db_session.commit()
    roles = {
        nombre: Rol(nombre=nombre, descripcion=nombre)
        for nombre in ("admin", "doctor", "researcher")
    }
    db_session.add_all(roles.values())
    db_session.commit()
    return {
        "institucion": espoch,
        "solca": solca,
        "roles": roles,
        "medico": _usuario(
            db_session,
            espoch,
            "medico@t.com",
            roles["doctor"],
            hashes_usuarios_sinteticos["medico@t.com"],
        ),
        "otro_medico": _usuario(
            db_session,
            espoch,
            "otro@t.com",
            roles["doctor"],
            hashes_usuarios_sinteticos["otro@t.com"],
        ),
        "medico_solca": _usuario(
            db_session,
            solca,
            "solca@t.com",
            roles["doctor"],
            hashes_usuarios_sinteticos["solca@t.com"],
        ),
        "admin": _usuario(
            db_session,
            espoch,
            "admin@t.com",
            roles["admin"],
            hashes_usuarios_sinteticos["admin@t.com"],
        ),
        "investigador": _usuario(
            db_session,
            espoch,
            "inv@t.com",
            roles["researcher"],
            hashes_usuarios_sinteticos["inv@t.com"],
        ),
    }


def _entrar(client: TestClient, correo: str) -> TestClient:
    respuesta = client.post("/auth/login", json={"correo": correo, "password": CLAVE})
    assert respuesta.status_code == 200, respuesta.text
    return client


def _alta(client: TestClient, **cambios) -> dict:
    datos = {
        "nombres": "Andrés",
        "apellidos": "Prueba",
        "documento": f"DOC-{uuid.uuid4().hex[:8].upper()}",
        "fecha_nacimiento": "1985-03-14",
        **cambios,
    }
    respuesta = client.post("/pacientes", json=datos)
    assert respuesta.status_code == 201, respuesta.text
    return {**respuesta.json(), **datos}


def _buscar(client: TestClient, **cuerpo):
    datos = {"tipo": "nombre", "consulta": "andres", **cuerpo}
    return client.post("/pacientes/buscar-identidad", json=datos)


def _sembrar(
    db,
    institucion_id: uuid.UUID,
    *,
    indice: int,
    nombres: str,
    apellidos: str,
    documento: str,
):
    paciente_id = uuid.uuid4()
    db.add(
        Paciente(
            id=paciente_id,
            institucion_id=institucion_id,
            seudonimo=f"PAC-{indice:08X}",
        )
    )
    db.add(
        IdentidadPaciente(
            paciente_id=paciente_id,
            nombres_cifrados=nombres,
            apellidos_cifrados=apellidos,
            documento_cifrado=documento,
            fecha_nacimiento_cifrada="1980-01-01",
            clave_version="prueba",
        )
    )
    return paciente_id


def _eventos(db, accion: str) -> list[Auditoria]:
    db.expire_all()
    return db.query(Auditoria).filter(Auditoria.accion == accion).order_by(Auditoria.id).all()


def test_b01_nombre_sin_tildes_mayusculas_y_sin_orden(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)

    for consulta in ("andres", "PRUEBA ANDRÉS", "andrés prueba", "  PRUEBA   andres "):
        respuesta = _buscar(client, consulta=consulta)
        assert respuesta.status_code == 200, respuesta.text
        datos = respuesta.json()
        assert datos["total"] == 1
        assert datos["incompleta"] is False
        assert [item["id"] for item in datos["items"]] == [paciente["id"]]
        assert datos["items"][0]["codigo"] == paciente["codigo"]
        assert datos["items"][0]["nombres"] == "Andrés"
        assert datos["items"][0]["apellidos"] == "Prueba"


def test_b02_documento_completo_canonico_y_parcial_sin_enumerar(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client, documento="0601234567")

    completo = _buscar(client, tipo="documento", consulta="0601234567")
    assert completo.status_code == 200
    assert [item["id"] for item in completo.json()["items"]] == [paciente["id"]]
    assert completo.json()["items"][0]["documento_enmascarado"] == "******4567"

    canonico = _buscar(client, tipo="documento", consulta="060-123-4567")
    assert canonico.status_code == 200
    assert [item["id"] for item in canonico.json()["items"]] == [paciente["id"]]

    for parcial in ("06012", "060123456", "06012345678"):
        respuesta = _buscar(client, tipo="documento", consulta=parcial)
        assert respuesta.status_code == 200, respuesta.text
        assert respuesta.json()["total"] == 0
        assert respuesta.json()["items"] == []
        assert "0601234567" not in respuesta.text


def test_b03_codigo_interno_sigue_buscando_sin_identidad(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    paciente_id = uuid.uuid4()
    db_session.add(
        Paciente(id=paciente_id, institucion_id=mundo["institucion"].id, seudonimo="PAC-SINID01")
    )
    db_session.commit()

    listado = client.get("/pacientes", params={"q": "sinid01"}).json()
    assert listado["total"] == 1
    assert listado["items"][0]["codigo"] == "PAC-SINID01"

    identidad = _buscar(client, consulta="sinid01")
    assert identidad.status_code == 200
    assert identidad.json()["total"] == 0


def test_b04_homonimos_se_distinguen_y_no_revelan_identidad_completa(client, mundo):
    _entrar(client, mundo["medico"])
    primero = _alta(client, documento="AB12345", fecha_nacimiento="1980-01-01")
    segundo = _alta(client, documento="AB67890", fecha_nacimiento="1990-02-02")
    assert primero["id"] != segundo["id"]

    respuesta = _buscar(client, consulta="andres prueba")
    assert respuesta.status_code == 200
    datos = respuesta.json()
    assert datos["total"] == 2
    items = datos["items"]
    assert {item["codigo"] for item in items} == {primero["codigo"], segundo["codigo"]}
    assert {item["documento_enmascarado"] for item in items} == {"***2345", "***7890"}
    assert sorted(item["codigo"] for item in items) == [item["codigo"] for item in items]
    for item in items:
        assert "fecha_nacimiento" not in item
        assert "documento" not in item
    for documento in ("AB12345", "AB67890", "1980-01-01", "1990-02-02"):
        assert documento not in respuesta.text

    identidad = client.get(f"/pacientes/{primero['id']}/identidad")
    assert identidad.status_code == 200
    assert identidad.json()["documento"] == "AB12345"
    assert identidad.json()["fecha_nacimiento"] == "1980-01-01"


def test_b05_485_registros_encuentra_ultimo_lote_y_pagina_con_total_real(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    institucion_id = mundo["institucion"].id
    objetivo_id = None
    for indice in range(1, 485):
        _sembrar(
            db_session,
            institucion_id,
            indice=indice,
            nombres="Paciente",
            apellidos=f"Sintético {indice}",
            documento=f"SYN-{indice:05d}",
        )
    objetivo_id = _sembrar(
        db_session,
        institucion_id,
        indice=485,
        nombres="Andrés",
        apellidos="Prueba",
        documento="0601234567",
    )
    db_session.commit()

    encontrado = _buscar(client, consulta="PRUEBA ANDRÉS")
    assert encontrado.status_code == 200
    assert encontrado.json()["total"] == 1
    assert [item["id"] for item in encontrado.json()["items"]] == [str(objetivo_id)]

    inicio = time.perf_counter()
    pagina_1 = _buscar(client, consulta="paciente", limite=20, desplazamiento=0)
    latencia_485 = time.perf_counter() - inicio
    pagina_2 = _buscar(client, consulta="paciente", limite=20, desplazamiento=20)
    print(f"B15 volumen=485 coincidencias=484 limite=20 latencia_ms={latencia_485 * 1000:.1f}")
    assert pagina_1.status_code == 200 and pagina_2.status_code == 200
    assert pagina_1.json()["total"] == 484
    assert pagina_2.json()["total"] == 484
    codigos_1 = [item["codigo"] for item in pagina_1.json()["items"]]
    codigos_2 = [item["codigo"] for item in pagina_2.json()["items"]]
    todos = sorted(codigos_1 + codigos_2)
    assert len(codigos_1) == 20 and len(codigos_2) == 20
    assert codigos_1 == sorted(codigos_1)
    assert codigos_2 == sorted(codigos_2)
    assert todos == sorted(todos)
    assert set(codigos_1).isdisjoint(codigos_2)
    assert codigos_1[0] == "PAC-00000001"
    assert codigos_2[0] == "PAC-00000015"


def test_limite_operativo_informa_busqueda_incompleta(client, mundo, db_session, monkeypatch):
    _entrar(client, mundo["medico"])
    for indice in range(1, 6):
        _sembrar(
            db_session,
            mundo["institucion"].id,
            indice=indice,
            nombres="Paciente",
            apellidos="Prueba",
            documento=f"SYN-{indice:05d}",
        )
    db_session.commit()
    monkeypatch.setenv("BUSQUEDA_IDENTIDAD_LIMITE_REGISTROS", "3")
    get_settings.cache_clear()
    try:
        respuesta = _buscar(client, consulta="paciente")
        assert respuesta.status_code == 200
        datos = respuesta.json()
        assert datos["incompleta"] is True
        assert datos["total"] == 3
        assert len(datos["items"]) == 3
        assert "No se pudo" not in respuesta.text
    finally:
        monkeypatch.delenv("BUSQUEDA_IDENTIDAD_LIMITE_REGISTROS", raising=False)
        get_settings.cache_clear()


def test_b06_archivados_excluidos_por_defecto_y_con_filtro(client, mundo):
    _entrar(client, mundo["medico"])
    archivado = _alta(client)
    assert client.post(f"/pacientes/{archivado['id']}/archivar").status_code == 200

    oculto = _buscar(client, consulta="andres")
    assert oculto.status_code == 200
    assert oculto.json()["total"] == 0

    visible = _buscar(client, consulta="andres", incluir_archivados=True)
    assert visible.status_code == 200
    assert visible.json()["total"] == 1
    assert visible.json()["items"][0]["archivado_en"] is not None


@pytest.mark.parametrize("quien", ["admin", "investigador"])
def test_b07_admin_e_investigador_no_buscan_identidades(client, mundo, quien):
    _entrar(client, mundo["medico"])
    _alta(client)
    _entrar(client, mundo[quien])
    respuesta = _buscar(client, consulta="andres")
    assert respuesta.status_code == 403
    assert "Andrés" not in respuesta.text
    assert "Prueba" not in respuesta.text


def test_b07_permiso_revocado_deja_de_buscar(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    _alta(client)
    rol = db_session.query(Rol).filter(Rol.nombre == "doctor").one()
    permiso = db_session.query(Permiso).filter(Permiso.codigo == "paciente.leer").one()
    db_session.query(RolPermiso).filter(
        RolPermiso.rol_id == rol.id, RolPermiso.permiso_id == permiso.id
    ).delete()
    db_session.commit()

    assert _buscar(client, consulta="andres").status_code == 403


def test_b07_otra_institucion_no_revela_existencia(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client, documento="0609998887")
    _entrar(client, mundo["medico_solca"])

    for cuerpo in (
        {"tipo": "nombre", "consulta": "andres"},
        {"tipo": "documento", "consulta": "0609998887"},
    ):
        respuesta = _buscar(client, **cuerpo)
        assert respuesta.status_code == 200
        assert respuesta.json() == {"total": 0, "incompleta": False, "items": []}
        assert paciente["codigo"] not in respuesta.text
        assert "Andrés" not in respuesta.text
        assert "0609998887" not in respuesta.text


def test_b08_respuesta_minima_no_store_auditoria_y_logs_sin_pii(client, mundo, db_session, caplog):
    caplog.set_level(logging.INFO, logger="optimus_thy")
    _entrar(client, mundo["medico"])
    paciente = _alta(client, documento="0601234567")

    respuesta = _buscar(client, consulta="PRUEBA ANDRÉS")
    assert respuesta.status_code == 200
    assert respuesta.headers["Cache-Control"] == "no-store"
    datos = respuesta.json()
    assert set(datos) == {"total", "incompleta", "items"}
    assert set(datos["items"][0]) == {
        "id",
        "codigo",
        "nombres",
        "apellidos",
        "documento_enmascarado",
        "total_casos",
        "archivado_en",
    }
    assert "fecha_nacimiento" not in respuesta.text
    assert "0601234567" not in respuesta.text

    busquedas = _eventos(db_session, "PATIENTS.PATIENT_IDENTITY_SEARCH")
    assert len(busquedas) == 1
    evento = busquedas[0]
    accion_esperada = f"{AuditModule.PATIENTS.value}.{AuditAction.PATIENT_IDENTITY_SEARCH.value}"
    assert evento.accion == accion_esperada
    assert evento.detalles is not None
    assert evento.detalles["request_type"] == "nombre"
    assert evento.detalles["resource_count"] == 1
    texto_auditoria = json.dumps(evento.detalles, ensure_ascii=False)
    for sensible in ("Andrés", "Prueba", "0601234567", "PRUEBA ANDRÉS", "1985-03-14"):
        assert sensible not in texto_auditoria
    revelaciones = _eventos(db_session, "PATIENTS.PII_REVEAL")
    assert len(revelaciones) == 1
    assert revelaciones[0].entidad_id is None
    assert revelaciones[0].detalles is not None
    assert revelaciones[0].detalles["resource_count"] == 1
    assert paciente["id"] in str(revelaciones[0].detalles["resource_ids"])

    assert "andres" not in caplog.text.lower()
    assert "0601234567" not in caplog.text
    assert "1985-03-14" not in caplog.text


def test_b13_particulas_y_nombres_cortos_con_termino_significativo(client, mundo):
    _entrar(client, mundo["medico"])
    _alta(client, nombres="Ana de la", apellidos="Cruz", documento="ZZ-44556")
    _alta(client, nombres="Li", apellidos="Wei", documento="YY-33445")

    con_particulas = _buscar(client, consulta="Ana de la Cruz")
    assert con_particulas.status_code == 200, con_particulas.text
    assert con_particulas.json()["total"] == 1
    assert con_particulas.json()["items"][0]["nombres"] == "Ana de la"

    nombre_corto = _buscar(client, consulta="Li Wei")
    assert nombre_corto.status_code == 200, nombre_corto.text
    assert nombre_corto.json()["total"] == 1
    assert nombre_corto.json()["items"][0]["apellidos"] == "Wei"


def test_b08_cero_resultados_tambien_audita_sin_pii(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    _alta(client)
    respuesta = _buscar(client, consulta="inexistente")
    assert respuesta.status_code == 200
    assert respuesta.json() == {"total": 0, "incompleta": False, "items": []}
    busquedas = _eventos(db_session, "PATIENTS.PATIENT_IDENTITY_SEARCH")
    assert len(busquedas) == 1
    assert busquedas[0].detalles is not None
    assert busquedas[0].detalles["resource_count"] == 0
    assert "inexistente" not in json.dumps(busquedas[0].detalles)
    assert _eventos(db_session, "PATIENTS.PII_REVEAL") == []


def test_b08_desplazamiento_fuera_de_rango_audita_total_sin_pii_reveal(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    _alta(client, documento="0601234567")
    respuesta = _buscar(client, tipo="documento", consulta="0601234567", desplazamiento=3)
    assert respuesta.status_code == 200
    assert respuesta.json() == {"total": 1, "incompleta": False, "items": []}
    busquedas = _eventos(db_session, "PATIENTS.PATIENT_IDENTITY_SEARCH")
    assert len(busquedas) == 1
    assert busquedas[0].detalles is not None
    assert busquedas[0].detalles["resource_count"] == 1
    assert _eventos(db_session, "PATIENTS.PII_REVEAL") == []


def test_b07_sin_sesion_rechaza_busqueda_sin_pii(client):
    respuesta = client.post(
        "/pacientes/buscar-identidad",
        json={"tipo": "nombre", "consulta": "andres"},
    )
    assert respuesta.status_code == 401
    assert "andres" not in respuesta.text.lower()
    assert "prueba" not in respuesta.text.lower()


@pytest.mark.parametrize(
    "cuerpo",
    [
        {"tipo": "nombre", "consulta": ""},
        {"tipo": "nombre", "consulta": "  "},
        {"tipo": "nombre", "consulta": "al"},
        {"tipo": "nombre", "consulta": "a b"},
        {"tipo": "nombre", "consulta": "a b c"},
        {"tipo": "nombre", "consulta": "a e i"},
        {"tipo": "nombre", "consulta": "ñ ñ ñ"},
        {"tipo": "nombre", "consulta": "de la"},
        {"tipo": "nombre", "consulta": "del"},
        {"tipo": "nombre", "consulta": "Li"},
        {"tipo": "documento", "consulta": "12"},
        {"tipo": "documento", "consulta": "0601234567; DROP"},
        {"tipo": "documento", "consulta": "a" * 21},
        {"tipo": "codigo", "consulta": "PAC-00000001"},
        {"tipo": "nombre", "consulta": "andres", "limite": 0},
        {"tipo": "nombre", "consulta": "andres", "desplazamiento": -1},
    ],
)
def test_b09_consulta_invalida_no_devuelve_identidades(client, mundo, cuerpo):
    _entrar(client, mundo["medico"])
    _alta(client)
    respuesta = client.post("/pacientes/buscar-identidad", json=cuerpo)
    assert respuesta.status_code == 422
    assert "Andrés" not in respuesta.text
    assert "Prueba" not in respuesta.text
    assert "invalid" not in respuesta.text.lower()
    assert set(respuesta.json()["error"]) == {"code", "message"}


def test_b08_rate_limit_especifico_por_usuario_y_retry_after(monkeypatch, test_engine, mundo):
    monkeypatch.setenv("BUSQUEDA_IDENTIDAD_POR_MINUTO", "2")
    monkeypatch.setenv("RATE_LIMIT_POR_MINUTO", "0")
    get_settings.cache_clear()
    app = create_app()
    TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def _override_session():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[session_dep] = _override_session
    try:
        with TestClient(app) as cliente:
            _entrar(cliente, mundo["medico"])
            cuerpo = {"tipo": "nombre", "consulta": "andres"}
            for _ in range(2):
                assert cliente.post("/pacientes/buscar-identidad", json=cuerpo).status_code == 200
            tercera = cliente.post("/pacientes/buscar-identidad", json=cuerpo)
            assert tercera.status_code == 429, tercera.text
            assert tercera.json()["error"]["code"] == "rate_limited"
            assert int(tercera.headers["Retry-After"]) >= 1

            _entrar(cliente, mundo["otro_medico"])
            assert cliente.post("/pacientes/buscar-identidad", json=cuerpo).status_code == 200
    finally:
        get_settings.cache_clear()


def test_b12_listado_y_detalle_siguen_seudonimizados(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client, documento="0605556667")

    listado = client.get("/pacientes")
    detalle = client.get(f"/pacientes/{paciente['id']}")
    for respuesta in (listado, detalle):
        assert respuesta.status_code == 200
        for valor in ("Andrés", "Prueba", "0605556667", "1985-03-14"):
            assert valor not in respuesta.text
    assert listado.json()["items"][0]["codigo"] == paciente["codigo"]


def test_b15_volumen_mayor_sintetico_registra_latencia(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    total_volumen = 2000
    institucion_id = mundo["institucion"].id
    for indice in range(1, total_volumen):
        _sembrar(
            db_session,
            institucion_id,
            indice=indice,
            nombres="Paciente",
            apellidos=f"Masivo {indice}",
            documento=f"VOL-{indice:05d}",
        )
    objetivo_id = _sembrar(
        db_session,
        institucion_id,
        indice=total_volumen,
        nombres="Andrés",
        apellidos="Prueba",
        documento="0609876543",
    )
    db_session.commit()

    inicio = time.perf_counter()
    amplia = _buscar(client, consulta="paciente", limite=20, desplazamiento=0)
    latencia_amplia = time.perf_counter() - inicio
    assert amplia.status_code == 200
    datos = amplia.json()
    assert datos["total"] == total_volumen - 1
    assert datos["incompleta"] is False
    assert len(datos["items"]) == 20
    assert [item["codigo"] for item in datos["items"]] == sorted(
        item["codigo"] for item in datos["items"]
    )

    inicio = time.perf_counter()
    objetivo = _buscar(client, consulta="PRUEBA ANDRÉS")
    latencia_objetivo = time.perf_counter() - inicio
    assert objetivo.status_code == 200
    assert objetivo.json()["total"] == 1
    assert [item["id"] for item in objetivo.json()["items"]] == [str(objetivo_id)]
    print(
        f"B15 volumen={total_volumen} amplia_ms={latencia_amplia * 1000:.1f} "
        f"objetivo_ms={latencia_objetivo * 1000:.1f}"
    )
