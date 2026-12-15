"""HU-030, HU-031 y HU-033: pacientes y casos."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from app.models.auditoria import Auditoria
from app.models.instituciones import Institucion
from app.models.pacientes import Paciente
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"
PACIENTE = {
    "nombres": "Ana María",
    "apellidos": "Pérez Quishpe",
    "documento": "0601234567",
    "fecha_nacimiento": "1980-05-17",
}


def _usuario(db, inst, correo, rol):
    usuario = Usuario(
        email=correo,
        nombre=correo,
        institucion_id=inst.id,
        activo=True,
        password_hash=hash_password(correo, CLAVE),
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    db.add(UsuarioRol(usuario_id=usuario.id, rol_id=rol.id))
    db.commit()
    return correo


@pytest.fixture()
def mundo(db_session):
    espoch = Institucion(nombre="ESPOCH", codigo="ESPOCH")
    solca = Institucion(nombre="SOLCA", codigo="SOLCA")
    db_session.add_all([espoch, solca])
    db_session.commit()
    roles = {n: Rol(nombre=n, descripcion=n) for n in ("admin", "doctor", "researcher")}
    db_session.add_all(roles.values())
    db_session.commit()
    return {
        "medico": _usuario(db_session, espoch, "medico@t.com", roles["doctor"]),
        "otro_medico": _usuario(db_session, espoch, "otro@t.com", roles["doctor"]),
        "medico_solca": _usuario(db_session, solca, "solca@t.com", roles["doctor"]),
        "admin": _usuario(db_session, espoch, "admin@t.com", roles["admin"]),
        "investigador": _usuario(db_session, espoch, "inv@t.com", roles["researcher"]),
    }


def _entrar(client: TestClient, correo: str) -> TestClient:
    assert client.post("/auth/login", json={"correo": correo, "password": CLAVE}).status_code == 200
    return client


def _documento() -> str:
    return f"DOC-{uuid.uuid4().hex[:8].upper()}"


def _alta(client: TestClient, **cambios) -> dict:
    datos = {**PACIENTE, "documento": _documento(), **cambios}
    respuesta = client.post("/pacientes", json=datos)
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()


def _acciones(db_session) -> list[str]:
    db_session.expire_all()
    return [a for (a,) in db_session.query(Auditoria.accion).order_by(Auditoria.id).all()]


def _veces(db_session, accion: str) -> int:
    return _acciones(db_session).count(accion)


# ------------------------------------------------------------- HU-030 ----


def test_alta_devuelve_codigo_interno_y_nunca_la_identidad(client, mundo):
    _entrar(client, mundo["medico"])
    respuesta = client.post("/pacientes", json=PACIENTE)
    assert respuesta.status_code == 201
    datos = respuesta.json()
    assert re.fullmatch(r"PAC-[0-9A-F]{8}", datos["codigo"])
    assert datos["total_casos"] == 0
    for dato in PACIENTE.values():
        assert dato not in respuesta.text
    assert set(datos) == {"id", "codigo", "creado_en", "total_casos", "archivado_en"}


def test_la_identidad_se_guarda_aparte_y_cifrada(client, mundo, test_engine):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    with test_engine.connect() as conn:
        (fila,) = conn.exec_driver_sql(
            "select nombres_cifrados, apellidos_cifrados, documento_cifrado, "
            "fecha_nacimiento_cifrada, clave_version from identidades_paciente"
        ).all()
        columnas_paciente = [
            c
            for (c,) in conn.exec_driver_sql(
                "select column_name from information_schema.columns where table_name = 'pacientes'"
            )
        ]
    for valor, original in zip(fila[:4], PACIENTE.values(), strict=True):
        assert bytes(valor) != original.encode()
        assert original.encode() not in bytes(valor)
    assert len(fila[4]) == 16
    # la tabla clínica no lleva ningún dato de identidad
    assert not {"nombres", "apellidos", "documento", "fecha_nacimiento"} & set(columnas_paciente)
    assert paciente["codigo"]


def test_el_alta_queda_en_la_bitacora_sin_datos_personales(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    _alta(client)
    assert _veces(db_session, "PATIENTS.PATIENT_CREATE") == 1
    texto = str(db_session.query(Auditoria.detalles).all())
    for dato in PACIENTE.values():
        assert dato not in texto


@pytest.mark.parametrize(
    "cambios",
    [
        {"nombres": ""},
        {"apellidos": "   "},
        {"documento": "12"},
        {"documento": "06 0123 45; DROP"},
        {"fecha_nacimiento": "2999-01-01"},
        {"fecha_nacimiento": "1850-01-01"},
        {"fecha_nacimiento": "no-es-fecha"},
    ],
)
def test_alta_rechaza_datos_no_validos(client, mundo, cambios):
    _entrar(client, mundo["medico"])
    assert client.post("/pacientes", json={**PACIENTE, **cambios}).status_code == 422


def test_alta_exige_todos_los_campos_minimos(client, mundo):
    _entrar(client, mundo["medico"])
    for campo in PACIENTE:
        cuerpo = {k: v for k, v in PACIENTE.items() if k != campo}
        assert client.post("/pacientes", json=cuerpo).status_code == 422


@pytest.mark.parametrize("quien", ["admin", "investigador"])
def test_solo_el_medico_registra_pacientes(client, mundo, quien):
    _entrar(client, mundo[quien])
    assert client.post("/pacientes", json=PACIENTE).status_code == 403


def test_los_codigos_no_se_repiten(client, mundo):
    _entrar(client, mundo["medico"])
    codigos = {_alta(client)["codigo"] for _ in range(25)}
    assert len(codigos) == 25


# ------------------------------------------------------------- HU-031 ----


def test_lista_busca_por_codigo_y_pagina(client, mundo):
    _entrar(client, mundo["medico"])
    altas = [_alta(client) for _ in range(5)]
    lista = client.get("/pacientes").json()
    assert lista["total"] == 5
    assert {p["codigo"] for p in lista["items"]} == {a["codigo"] for a in altas}

    buscado = altas[2]["codigo"]
    encontrado = client.get("/pacientes", params={"q": buscado[:8].lower()}).json()
    assert [p["codigo"] for p in encontrado["items"]] == [buscado]

    pagina = client.get("/pacientes", params={"limite": 2, "desplazamiento": 4}).json()
    assert pagina["total"] == 5 and len(pagina["items"]) == 1
    assert client.get("/pacientes", params={"limite": 0}).status_code == 422


def test_lista_admite_orden_y_direccion_validados(client, mundo):
    _entrar(client, mundo["medico"])

    for params in (
        {"orden": "fecha"},
        {"orden": "codigo", "direccion": "ascendente"},
        {"direccion": "up"},
    ):
        assert client.get("/pacientes", params=params).status_code == 422


def test_orden_de_pacientes_es_global_y_estable_en_tres_paginas(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    institucion_id = (
        db_session.query(Usuario.institucion_id).filter(Usuario.email == mundo["medico"]).scalar()
    )
    fecha = datetime(2026, 1, 1, tzinfo=UTC)
    pacientes = [
        Paciente(
            id=uuid.UUID(int=indice),
            institucion_id=institucion_id,
            seudonimo=f"PAC-{45 - indice:08X}",
            creado_en=fecha,
        )
        for indice in range(1, 46)
    ]
    db_session.add_all(pacientes)
    db_session.commit()

    def recorrer(orden: str, direccion: str) -> list[dict]:
        salida = []
        for desplazamiento in (0, 20, 40):
            pagina = client.get(
                "/pacientes",
                params={
                    "orden": orden,
                    "direccion": direccion,
                    "limite": 20,
                    "desplazamiento": desplazamiento,
                },
            ).json()
            assert pagina["total"] == 45
            salida.extend(pagina["items"])
        return salida

    ascendente = recorrer("codigo", "asc")
    descendente = recorrer("codigo", "desc")
    por_fecha = recorrer("creado_en", "desc")

    assert [p["codigo"] for p in ascendente] == sorted(p.seudonimo for p in pacientes)
    assert [p["codigo"] for p in descendente] == sorted(
        (p.seudonimo for p in pacientes), reverse=True
    )
    assert [p["id"] for p in por_fecha] == [
        str(p.id) for p in sorted(pacientes, key=lambda p: p.id)
    ]
    assert len({p["id"] for p in ascendente}) == 45


def test_lista_ordena_por_codigo_antes_de_paginar(client, mundo):
    _entrar(client, mundo["medico"])
    altas = [_alta(client) for _ in range(5)]
    esperado = sorted(p["codigo"] for p in altas)

    ascendente = client.get("/pacientes", params={"orden": "codigo", "direccion": "asc"}).json()
    pagina = client.get(
        "/pacientes",
        params={"orden": "codigo", "direccion": "asc", "limite": 2, "desplazamiento": 2},
    ).json()

    assert ascendente["total"] == len(altas)
    assert [p["codigo"] for p in ascendente["items"]] == esperado
    assert [p["codigo"] for p in pagina["items"]] == esperado[2:4]


def test_la_busqueda_trata_los_comodines_como_texto(client, mundo):
    _entrar(client, mundo["medico"])
    _alta(client)
    assert client.get("/pacientes", params={"q": "%"}).json()["total"] == 0
    assert client.get("/pacientes", params={"q": "_"}).json()["total"] == 0


def test_cada_medico_ve_solo_pacientes_de_su_institucion(client, mundo):
    _entrar(client, mundo["medico"])
    propio = _alta(client)
    _entrar(client, mundo["medico_solca"])
    assert client.get("/pacientes").json()["total"] == 0
    assert client.get(f"/pacientes/{propio['id']}").status_code == 404
    assert client.post(f"/pacientes/{propio['id']}/casos").status_code == 404
    _entrar(client, mundo["otro_medico"])
    assert client.get(f"/pacientes/{propio['id']}").status_code == 200


@pytest.mark.parametrize("quien", ["admin", "investigador"])
def test_admin_e_investigador_no_ven_pacientes(client, mundo, quien):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    _entrar(client, mundo[quien])
    assert client.get("/pacientes").status_code == 403
    assert client.get(f"/pacientes/{paciente['id']}").status_code == 403


def test_cada_consulta_queda_en_la_bitacora(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    antes = _veces(db_session, "PATIENTS.PATIENT_READ")
    client.get("/pacientes")
    client.get(f"/pacientes/{paciente['id']}")
    assert _veces(db_session, "PATIENTS.PATIENT_READ") == antes + 2


def test_id_mal_formado_o_inexistente_da_404(client, mundo):
    _entrar(client, mundo["medico"])
    assert client.get("/pacientes/no-es-uuid").status_code == 404
    assert client.get(f"/pacientes/{uuid.uuid4()}").status_code == 404
    assert client.get(f"/casos/{uuid.uuid4()}").status_code == 404


# ------------------------------------------------------------- HU-033 ----


def test_un_paciente_puede_tener_varios_casos(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    casos = [client.post(f"/pacientes/{paciente['id']}/casos") for _ in range(3)]
    assert all(c.status_code == 201 for c in casos)
    codigos = {c.json()["codigo"] for c in casos}
    assert len(codigos) == 3
    assert all(re.fullmatch(r"CASO-[0-9A-F]{8}", c) for c in codigos)

    detalle = client.get(f"/pacientes/{paciente['id']}").json()
    assert detalle["total_casos"] == 3
    assert {c["codigo"] for c in detalle["casos"]} == codigos
    assert all(c["paciente_codigo"] == paciente["codigo"] for c in detalle["casos"])


def test_el_caso_muestra_su_contenido(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    caso = client.post(f"/pacientes/{paciente['id']}/casos").json()
    detalle = client.get(f"/casos/{caso['id']}").json()
    assert detalle["codigo"] == caso["codigo"]
    assert detalle["paciente_codigo"] == paciente["codigo"]
    assert detalle["tiene_ficha"] is False
    assert (detalle["documentos"], detalle["imagenes"], detalle["consentimientos"]) == (0, 0, 0)


def test_un_caso_de_otra_institucion_da_404(client, mundo):
    _entrar(client, mundo["medico"])
    caso = client.post(f"/pacientes/{_alta(client)['id']}/casos").json()
    _entrar(client, mundo["medico_solca"])
    assert client.get(f"/casos/{caso['id']}").status_code == 404


def test_crear_y_leer_casos_queda_en_la_bitacora(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    caso = client.post(f"/pacientes/{_alta(client)['id']}/casos").json()
    client.get(f"/casos/{caso['id']}")
    assert _veces(db_session, "PATIENTS.CASE_CREATE") == 1
    assert _veces(db_session, "PATIENTS.RECORD_READ") == 1


# ------------------------------------------------------------- TES-327 ----


def test_patch_corrige_la_identidad_y_no_la_devuelve(client, mundo, test_engine):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    nuevos = {
        "nombres": "Ana Isabel",
        "apellidos": "Pérez Cando",
        "documento": "0601234568",
        "fecha_nacimiento": "1981-06-18",
    }
    respuesta = client.patch(f"/pacientes/{paciente['id']}", json=nuevos)
    assert respuesta.status_code == 200, respuesta.text
    datos = respuesta.json()
    assert set(datos) == {"id", "codigo", "creado_en", "total_casos", "archivado_en"}
    assert datos["id"] == paciente["id"] and datos["codigo"] == paciente["codigo"]
    for valor in nuevos.values():
        assert valor not in respuesta.text
    with test_engine.connect() as conn:
        (fila,) = conn.exec_driver_sql(
            "select nombres_cifrados, documento_cifrado from identidades_paciente"
        ).all()
    for valor, original in zip(fila, (nuevos["nombres"], nuevos["documento"]), strict=True):
        assert bytes(valor) != original.encode()
        assert original.encode() not in bytes(valor)
    assert client.get(f"/pacientes/{paciente['id']}/identidad").json() == nuevos


def test_patch_solo_cambia_los_campos_enviados(client, mundo):
    _entrar(client, mundo["medico"])
    documento = _documento()
    paciente = _alta(client, documento=documento)
    respuesta = client.patch(f"/pacientes/{paciente['id']}", json={"nombres": "Ana Isabel"})
    assert respuesta.status_code == 200
    identidad = client.get(f"/pacientes/{paciente['id']}/identidad").json()
    assert identidad == {**PACIENTE, "documento": documento, "nombres": "Ana Isabel"}


@pytest.mark.parametrize(
    "cambios",
    [
        {"nombres": ""},
        {"apellidos": "   "},
        {"documento": "12"},
        {"documento": "06 0123 45; DROP"},
        {"fecha_nacimiento": "2999-01-01"},
        {"fecha_nacimiento": "1850-01-01"},
        {"fecha_nacimiento": "no-es-fecha"},
        {"nombres": None},
    ],
)
def test_patch_rechaza_datos_no_validos(client, mundo, cambios):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    assert client.patch(f"/pacientes/{paciente['id']}", json=cambios).status_code == 422


def test_patch_sin_campos_da_422(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    assert client.patch(f"/pacientes/{paciente['id']}", json={}).status_code == 422


def test_patch_documento_duplicado_da_409_sin_revelarlo(client, mundo):
    _entrar(client, mundo["medico"])
    primero = _alta(client)
    _alta(client, documento="0607654321")
    respuesta = client.patch(f"/pacientes/{primero['id']}", json={"documento": "0607654321"})
    assert respuesta.status_code == 409
    assert "0607654321" not in respuesta.text
    assert respuesta.json()["error"]["code"] == "posible_duplicado"


def test_el_documento_duplicado_solo_se_compara_dentro_de_la_institucion(client, mundo):
    _entrar(client, mundo["medico"])
    _alta(client, documento="0607654321")
    _entrar(client, mundo["medico_solca"])
    paciente = _alta(client)
    respuesta = client.patch(f"/pacientes/{paciente['id']}", json={"documento": "0607654321"})
    assert respuesta.status_code == 200, respuesta.text


@pytest.mark.parametrize("quien", ["admin", "investigador"])
def test_solo_el_medico_corrige_pacientes(client, mundo, quien):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    _entrar(client, mundo[quien])
    respuesta = client.patch(f"/pacientes/{paciente['id']}", json={"nombres": "Ana Isabel"})
    assert respuesta.status_code == 403


def test_patch_de_otra_institucion_o_inexistente_da_404(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    _entrar(client, mundo["medico_solca"])
    assert client.patch(f"/pacientes/{paciente['id']}", json={"nombres": "Otra"}).status_code == 404
    _entrar(client, mundo["medico"])
    assert client.patch(f"/pacientes/{uuid.uuid4()}", json={"nombres": "Otra"}).status_code == 404
    assert client.patch("/pacientes/no-es-uuid", json={"nombres": "Otra"}).status_code == 404


def test_patch_audita_los_campos_cambiados_sin_valores(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    respuesta = client.patch(
        f"/pacientes/{paciente['id']}",
        json={"nombres": "Ana Isabel", "documento": "0601234568"},
    )
    assert respuesta.status_code == 200
    assert _veces(db_session, "PATIENTS.PATIENT_UPDATE") == 1
    db_session.expire_all()
    (detalles,) = (
        db_session.query(Auditoria.detalles)
        .filter(Auditoria.accion == "PATIENTS.PATIENT_UPDATE")
        .one()
    )
    assert detalles["changed_fields"] == "nombres.documento"
    for valor in ("Ana Isabel", "0601234568"):
        assert valor not in str(detalles)


def test_patch_sin_cambios_reales_no_audita(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    respuesta = client.patch(f"/pacientes/{paciente['id']}", json={"nombres": PACIENTE["nombres"]})
    assert respuesta.status_code == 200
    assert _veces(db_session, "PATIENTS.PATIENT_UPDATE") == 0


def test_la_identidad_solo_se_revela_en_su_ruta_y_queda_auditada(client, mundo, db_session):
    _entrar(client, mundo["medico"])
    documento = _documento()
    paciente = _alta(client, documento=documento)
    respuesta = client.get(f"/pacientes/{paciente['id']}/identidad")
    assert respuesta.status_code == 200
    assert respuesta.json() == {**PACIENTE, "documento": documento}
    assert _veces(db_session, "PATIENTS.PII_REVEAL") == 1
    for url in ("/pacientes", f"/pacientes/{paciente['id']}"):
        texto = client.get(url).text
        for valor in (*PACIENTE.values(), documento):
            assert valor not in texto


def test_la_identidad_exige_permiso_y_respeta_la_institucion(client, mundo):
    _entrar(client, mundo["medico"])
    paciente = _alta(client)
    assert client.get(f"/pacientes/{paciente['id']}/identidad").status_code == 200
    assert client.get(f"/pacientes/{uuid.uuid4()}/identidad").status_code == 404
    _entrar(client, mundo["medico_solca"])
    assert client.get(f"/pacientes/{paciente['id']}/identidad").status_code == 404
    _entrar(client, mundo["admin"])
    assert client.get(f"/pacientes/{paciente['id']}/identidad").status_code == 403


def test_patch_documento_equivalente_sin_separadores_da_409(client, mundo) -> None:
    _entrar(client, mundo["medico"])
    _alta(client, documento="AB12345")
    paciente = _alta(client, documento="CD12345")

    respuesta = client.patch(f"/pacientes/{paciente['id']}", json={"documento": "ab-12345"})

    assert respuesta.status_code == 409
    assert respuesta.json()["error"]["code"] == "posible_duplicado"
