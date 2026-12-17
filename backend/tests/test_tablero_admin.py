"""Pruebas del tablero administrativo (TES-358)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from sqlalchemy.orm import Session

from app.models.auditoria import Auditoria
from app.models.fichas import Caso
from app.models.imagenes import Imagen, Inferencia, ModeloIA
from app.models.instituciones import Institucion
from app.models.pacientes import Paciente
from app.models.usuarios import Rol, Usuario, UsuarioRol
from app.security.passwords import hash_password

CLAVE = "claveSegura-123"


@pytest.fixture()
def mundo(db_session: Session) -> dict[str, object]:
    institucion = Institucion(nombre="Institución sintética", codigo="TABLERO")
    db_session.add(institucion)
    db_session.flush()
    roles = {}
    for nombre_rol in ("admin", "doctor"):
        rol = db_session.query(Rol).filter_by(nombre=nombre_rol).first()
        if rol is None:
            rol = Rol(nombre=nombre_rol, descripcion=nombre_rol)
            db_session.add(rol)
            db_session.flush()
        roles[nombre_rol] = rol
    usuarios = []
    for nombre, role in (("admin-tablero", roles["admin"]), ("doctor-tablero", roles["doctor"])):
        correo = f"{nombre}@test.local"
        usuario = Usuario(
            institucion_id=institucion.id,
            email=correo,
            nombre=nombre,
            password_hash=hash_password(correo, CLAVE),
        )
        db_session.add(usuario)
        db_session.flush()
        db_session.add(UsuarioRol(usuario_id=usuario.id, rol_id=role.id))
        usuarios.append(usuario)
    db_session.commit()
    return {"institucion": institucion, "admin": usuarios[0], "doctor": usuarios[1]}


def entrar(client, correo: str) -> None:
    respuesta = client.post("/auth/login", json={"correo": correo, "password": CLAVE})
    assert respuesta.status_code == 200, respuesta.text


def servicios_ok(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.usuarios.get_cliente_ia",
        lambda: SimpleNamespace(health=lambda: {"status": "ok"}),
    )
    monkeypatch.setattr(
        "app.api.usuarios.get_storage",
        lambda: SimpleNamespace(health=lambda: True),
    )


def test_volumen_refleja_recuentos_reales(client, db_session: Session, mundo, monkeypatch) -> None:
    institucion = mundo["institucion"]
    paciente = Paciente(institucion_id=institucion.id, seudonimo="paciente-sintetico")
    db_session.add(paciente)
    db_session.flush()
    caso = Caso(
        institucion_id=institucion.id, paciente_id=paciente.id, codigo_caso="caso-sintetico"
    )
    db_session.add(caso)
    db_session.flush()
    imagen = Imagen(caso_id=caso.id, ruta_s3="sintetico/imagen", hash_sha256="a" * 64)
    modelo = ModeloIA(nombre="Modelo sintético", version="1", hash_pesos="b" * 64)
    db_session.add_all([imagen, modelo])
    db_session.flush()
    db_session.add(Inferencia(imagen_id=imagen.id, modelo_ia_id=modelo.id, resultado="benigno"))
    db_session.commit()
    servicios_ok(monkeypatch)
    entrar(client, mundo["admin"].email)

    respuesta = client.get("/administrador/tablero")

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["volumen"] == {
        "pacientes": 1,
        "casos": 1,
        "imagenes": 1,
        "inferencias": 1,
        "usuarios": 2,
    }
    assert len(respuesta.json()["actividad_diaria"]) == 7

    treinta = client.get("/administrador/tablero", params={"dias": 30})
    assert treinta.status_code == 200
    assert len(treinta.json()["actividad_diaria"]) == 30

    assert client.get("/administrador/tablero", params={"dias": 0}).status_code == 422
    assert client.get("/administrador/tablero", params={"dias": 91}).status_code == 422


def test_actividad_agrega_eventos_recientes_por_accion(
    client, db_session: Session, mundo, monkeypatch
) -> None:
    ahora = datetime.now(UTC)
    institucion = mundo["institucion"]
    for accion, ocurrio in (
        ("TEST.ACTION", ahora - timedelta(hours=2)),
        ("TEST.ACTION", ahora - timedelta(hours=1)),
        ("USER.CREATE", ahora - timedelta(days=8)),
    ):
        db_session.add(
            Auditoria(
                institucion_id=institucion.id,
                accion=accion,
                entidad="SYSTEM",
                ocurrido_en=ocurrio,
            )
        )
    db_session.commit()
    servicios_ok(monkeypatch)
    entrar(client, mundo["admin"].email)

    respuesta = client.get("/administrador/tablero")

    assert respuesta.status_code == 200
    actividad = respuesta.json()["actividad"]
    evento = next(fila for fila in actividad if fila["accion"] == "TEST.ACTION")
    assert evento["total"] == 2
    assert all(fila["accion"] != "USER.CREATE" for fila in actividad)
    assert datetime.fromisoformat(evento["ultima"]).tzinfo is not None


def test_servicio_ia_sin_modelos_se_muestra_degradado(client, mundo, monkeypatch) -> None:
    servicios_ok(monkeypatch)
    salud = {
        "status": "degradado",
        "modelos": {
            "detector": {
                "cargado": False,
                "archivo": "best_yolo.pt",
                "detalle": "Falta el archivo de pesos /modelos/best_yolo.pt.",
            },
            "segmentador": {"cargado": True, "archivo": "best_bgaunet.keras"},
        },
    }
    monkeypatch.setattr(
        "app.api.usuarios.get_cliente_ia",
        lambda: SimpleNamespace(health=lambda: salud),
    )
    entrar(client, mundo["admin"].email)

    respuesta = client.get("/administrador/tablero")

    assert respuesta.status_code == 200
    servicios = {servicio["nombre"]: servicio for servicio in respuesta.json()["servicios"]}
    assert servicios["servicio_ia"]["estado"] == "degradado"
    assert servicios["servicio_ia"]["detalle"] == (
        "No se puede inferir: detector (best_yolo.pt): falta el archivo de pesos."
    )
    assert "/modelos" not in servicios["servicio_ia"]["detalle"]


def test_sin_permiso_de_auditoria_responde_403(client, mundo) -> None:
    entrar(client, mundo["doctor"].email)
    assert client.get("/administrador/tablero").status_code == 403


def test_servicio_ia_caido_informa_que_no_respondio(client, mundo, monkeypatch) -> None:
    servicios_ok(monkeypatch)

    def fallar() -> dict[str, object]:
        raise RuntimeError("sin conexión")

    monkeypatch.setattr(
        "app.api.usuarios.get_cliente_ia",
        lambda: SimpleNamespace(health=fallar),
    )
    entrar(client, mundo["admin"].email)

    respuesta = client.get("/administrador/tablero")

    assert respuesta.status_code == 200
    servicios = {servicio["nombre"]: servicio for servicio in respuesta.json()["servicios"]}
    assert servicios["servicio_ia"]["estado"] == "caido"
    assert servicios["servicio_ia"]["detalle"] == (
        "El servicio de IA no respondió a la comprobación de salud."
    )


AHORA = datetime(2026, 12, 15, 7, 32, tzinfo=UTC)  # 02:32 en America/Guayaquil


def _congelar_reloj(monkeypatch) -> None:
    monkeypatch.setattr("app.api.usuarios._ahora_utc", lambda: AHORA)


def _sembrar(db_session: Session, institucion, eventos: list[tuple[str, datetime]]) -> None:
    for accion, ocurrio in eventos:
        db_session.add(
            Auditoria(
                institucion_id=institucion.id,
                accion=accion,
                entidad="SYSTEM",
                ocurrido_en=ocurrio,
            )
        )
    db_session.commit()


def test_dias_se_agrupan_por_fecha_local_y_el_rango_es_exacto(
    client, db_session: Session, mundo, monkeypatch
) -> None:
    _congelar_reloj(monkeypatch)
    _sembrar(
        db_session,
        mundo["institucion"],
        [
            # 23:59 local del 14 y 00:00 local del 15: caen en días distintos.
            ("TEST.X", datetime(2026, 12, 15, 4, 59, tzinfo=UTC)),
            ("TEST.X", datetime(2026, 12, 15, 5, 0, tzinfo=UTC)),
            # Justo antes del primer día local del rango de 7 días (9 dic 00:00 = 05:00Z).
            ("TEST.X", datetime(2026, 12, 9, 4, 59, tzinfo=UTC)),
            ("TEST.X", datetime(2026, 12, 9, 5, 0, tzinfo=UTC)),
        ],
    )
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad", params={"dias": 7}).json()

    assert cuerpo["periodo"] == {
        "dias": 7,
        "zona_horaria": "America/Guayaquil",
        "desde": "2026-12-09",
        "hasta": "2026-12-15",
        "consultado_en": "2026-12-15T07:32:00Z",
        "ultimo_dia_en_curso": True,
    }
    diaria = {fila["fecha"]: fila["total"] for fila in cuerpo["actividad_diaria"]}
    assert cuerpo["actividad_diaria"][0]["fecha"] == "2026-12-09"
    assert len(diaria) == 7
    assert diaria["2026-12-14"] == 1
    assert diaria["2026-12-15"] >= 1
    assert diaria["2026-12-09"] >= 1
    ranking = {fila["accion"]: fila["total"] for fila in cuerpo["actividad"]}
    assert ranking["TEST.X"] == 3
    assert sum(diaria.values()) == cuerpo["total_eventos"]
    assert sum(fila["total"] for fila in cuerpo["actividad_modulo"]) == cuerpo["total_eventos"]


def test_endpoint_de_actividad_no_devuelve_volumen_ni_servicios(client, mundo, monkeypatch) -> None:
    _congelar_reloj(monkeypatch)
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad", params={"dias": 30}).json()

    assert "volumen" not in cuerpo and "servicios" not in cuerpo
    assert len(cuerpo["actividad_diaria"]) == 30
    assert client.get("/administrador/tablero/actividad", params={"dias": 91}).status_code == 422


def test_tablero_incluye_periodo_y_comprobacion_de_servicios(client, mundo, monkeypatch) -> None:
    _congelar_reloj(monkeypatch)
    servicios_ok(monkeypatch)
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero").json()

    assert cuerpo["periodo"]["hasta"] == "2026-12-15"
    assert cuerpo["servicios_comprobados_en"] == "2026-12-15T07:32:00Z"
    assert cuerpo["total_tipos_evento"] >= len(cuerpo["actividad"])


def test_empate_en_ranking_se_resuelve_por_ultima_ocurrencia_y_luego_codigo(
    client, db_session: Session, mundo, monkeypatch
) -> None:
    _congelar_reloj(monkeypatch)
    _sembrar(
        db_session,
        mundo["institucion"],
        [
            ("B.ACCION", datetime(2026, 12, 14, 12, 0, tzinfo=UTC)),
            ("A.ACCION", datetime(2026, 12, 14, 12, 0, tzinfo=UTC)),
            ("C.ACCION", datetime(2026, 12, 14, 13, 0, tzinfo=UTC)),
        ],
    )
    entrar(client, mundo["admin"].email)

    acciones = [
        fila["accion"]
        for fila in client.get("/administrador/tablero/actividad").json()["actividad"]
    ]

    assert acciones.index("C.ACCION") < acciones.index("A.ACCION") < acciones.index("B.ACCION")


def test_actividad_sin_sesion_responde_401_y_sin_permiso_403(client, mundo) -> None:
    assert client.get("/administrador/tablero/actividad").status_code == 401
    entrar(client, mundo["doctor"].email)
    assert client.get("/administrador/tablero/actividad").status_code == 403


def test_actividad_no_cuenta_otra_institucion_ni_eventos_futuros(
    client, db_session: Session, mundo, monkeypatch
) -> None:
    _congelar_reloj(monkeypatch)
    ajena = Institucion(nombre="Otra institución", codigo="AJENA")
    db_session.add(ajena)
    db_session.commit()
    _sembrar(db_session, ajena, [("AJENA.X", datetime(2026, 12, 14, 12, 0, tzinfo=UTC))])
    _sembrar(
        db_session,
        mundo["institucion"],
        [
            ("TEST.Y", datetime(2026, 12, 14, 12, 0, tzinfo=UTC)),
            ("TEST.FUTURO", AHORA + timedelta(minutes=1)),
        ],
    )
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad").json()

    acciones = {fila["accion"] for fila in cuerpo["actividad"]}
    assert "TEST.Y" in acciones
    assert not acciones & {"AJENA.X", "TEST.FUTURO"}


def test_ultima_actividad_global_aunque_su_accion_quede_fuera_del_top_10(
    client, db_session: Session, mundo, monkeypatch
) -> None:
    _congelar_reloj(monkeypatch)
    base = datetime(2026, 12, 13, 12, 0, tzinfo=UTC)
    eventos = [
        (f"MOD.ACCION_{indice:02d}", base + timedelta(minutes=indice))
        for indice in range(10)
        for _ in range(3)
    ]
    eventos.append(("MOD.RARA", datetime(2026, 12, 15, 5, 0, tzinfo=UTC)))
    _sembrar(db_session, mundo["institucion"], eventos)
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad").json()

    assert len(cuerpo["actividad"]) == 10
    assert all(fila["accion"] != "MOD.RARA" for fila in cuerpo["actividad"])
    assert cuerpo["total_tipos_evento"] == 11
    assert cuerpo["ultima_actividad"] == "2026-12-15T05:00:00Z"
    assert sum(fila["total"] for fila in cuerpo["actividad"]) <= cuerpo["total_eventos"]


def test_90_dias_cruzan_mes_y_anio_con_fechas_continuas(client, mundo, monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.usuarios._ahora_utc", lambda: datetime(2027, 1, 3, 12, 0, tzinfo=UTC)
    )
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad", params={"dias": 90}).json()

    fechas = [fila["fecha"] for fila in cuerpo["actividad_diaria"]]
    assert len(fechas) == len(set(fechas)) == 90
    assert fechas[0] == "2026-10-06" and fechas[-1] == "2027-01-03"
    assert fechas == sorted(fechas)


def test_sin_eventos_no_hay_ultima_actividad(client, mundo, monkeypatch) -> None:
    _congelar_reloj(monkeypatch)
    entrar(client, mundo["admin"].email)

    cuerpo = client.get("/administrador/tablero/actividad").json()

    # La consulta propia se audita después del snapshot: no puede aparecer en él.
    assert cuerpo["total_eventos"] == 0
    assert cuerpo["ultima_actividad"] is None
    assert cuerpo["actividad"] == []


def test_actividad_no_consulta_servicios(client, mundo, monkeypatch) -> None:
    _congelar_reloj(monkeypatch)

    def _prohibido(*_args, **_kwargs):
        raise AssertionError("no debe comprobar servicios")

    monkeypatch.setattr("app.api.usuarios.get_cliente_ia", _prohibido)
    monkeypatch.setattr("app.api.usuarios.get_storage", _prohibido)
    entrar(client, mundo["admin"].email)

    assert client.get("/administrador/tablero/actividad").status_code == 200


def test_filtro_de_auditoria_sigue_usando_dias_utc(client, db_session: Session, mundo) -> None:
    _sembrar(
        db_session,
        mundo["institucion"],
        [
            ("TEST.DIA_LOCAL_ANTERIOR", datetime(2026, 12, 15, 4, 59, tzinfo=UTC)),
            ("TEST.MEDIANOCHE_LOCAL", datetime(2026, 12, 15, 5, 0, tzinfo=UTC)),
        ],
    )
    entrar(client, mundo["admin"].email)

    cuerpo = client.get(
        "/auditoria", params={"desde": "2026-12-15", "hasta": "2026-12-15", "accion": "TEST."}
    ).json()
    dia_anterior = client.get(
        "/auditoria", params={"desde": "2026-12-14", "hasta": "2026-12-14", "accion": "TEST."}
    ).json()

    assert {fila["accion"] for fila in cuerpo["items"]} == {
        "TEST.DIA_LOCAL_ANTERIOR",
        "TEST.MEDIANOCHE_LOCAL",
    }
    assert dia_anterior["items"] == []
