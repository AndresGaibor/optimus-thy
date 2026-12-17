"""Observabilidad de errores de la aplicación."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from importlib import import_module
from typing import Any

import pytest
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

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


def test_reporte_guarda_detalle_y_sanea_contexto(client: TestClient, db_session: Session) -> None:
    respuesta = client.post(
        "/observabilidad/errores",
        json={
            "mensaje": "Fallo con contexto",
            "tipo": "TypeError",
            "severidad": "warning",
            "componente": "api",
            "codigo_http": 502,
            "codigo_error": "upstream_error",
            "version_app": "1.2.3",
            "ruta": "/administrador/errores",
            "contexto": {
                "correo": "ana@example.test",
                "url": "https://app.test/x?token=abc123",
                "intentos": 2,
                "anidado": {"accion": "cargar"},
            },
        },
    )

    assert respuesta.status_code == 201, respuesta.text
    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.severidad == "warning"
    assert fila.componente == "api"
    assert fila.codigo_http == 502
    assert fila.codigo_error == "upstream_error"
    assert fila.version_app == "1.2.3"
    assert fila.contexto is not None
    assert "ana@example.test" not in str(fila.contexto)
    assert "abc123" not in str(fila.contexto)
    assert fila.contexto["intentos"] == 2
    assert fila.contexto["anidado"] == {"accion": "cargar"}


def test_5xx_y_validacion_se_registran_sin_duplicar_500(bare_app, db_session: Session) -> None:
    @bare_app.get("/fallo-upstream-observabilidad")
    async def fallo_upstream() -> JSONResponse:
        return JSONResponse(
            status_code=502,
            content={
                "error": {"code": "upstream_error", "message": "Servicio de IA no disponible"},
                "request_id": "req-502",
            },
        )

    @bare_app.get("/boom-observabilidad-2")
    async def boom() -> None:
        raise RuntimeError("fallo no controlado único")

    client = TestClient(bare_app, raise_server_exceptions=False)
    assert (
        client.get(
            "/fallo-upstream-observabilidad", headers={"X-Request-ID": "req-502"}
        ).status_code
        == 502
    )
    assert (
        client.get("/boom-observabilidad-2", headers={"X-Request-ID": "req-500"}).status_code == 500
    )
    assert client.post("/auth/login", json={"correo": "incompleto"}).status_code == 422
    assert client.get("/auth/me").status_code == 401

    db_session.expire_all()
    filas = db_session.scalars(select(ErrorApp).order_by(ErrorApp.id)).all()
    assert len(filas) == 3
    upstream = filas[0]
    assert upstream.origen == "backend"
    assert upstream.componente == "http"
    assert upstream.severidad == "error"
    assert upstream.codigo_http == 502
    assert upstream.codigo_error is None
    assert upstream.tipo == "HTTP502"
    assert upstream.mensaje == "Respuesta HTTP 502"
    assert upstream.request_id == "req-502"
    assert upstream.ruta == "/fallo-upstream-observabilidad"
    no_controlado = filas[1]
    assert no_controlado.componente == "api"
    assert no_controlado.codigo_http == 500
    assert no_controlado.codigo_error == "internal_error"
    assert no_controlado.request_id == "req-500"
    validacion = filas[2]
    assert validacion.severidad == "warning"
    assert validacion.codigo_http == 422
    assert validacion.codigo_error == "validation_error"
    assert validacion.ruta == "/auth/login"


def test_4xx_de_permiso_y_no_encontrado_se_registran_como_warning(
    bare_app, db_session: Session
) -> None:
    from app.auth.errors import Prohibido

    @bare_app.get("/prohibido-observabilidad")
    async def prohibido() -> None:
        raise Prohibido()

    @bare_app.get("/no-encontrado-observabilidad")
    async def no_encontrado() -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={
                "error": {"code": "not_found", "message": "Recurso no encontrado"},
                "request_id": "req-404",
            },
        )

    client = TestClient(bare_app, raise_server_exceptions=False)
    assert client.get("/prohibido-observabilidad").status_code == 403
    assert client.get("/no-encontrado-observabilidad").status_code == 404
    assert client.get("/auth/me").status_code == 401

    db_session.expire_all()
    filas = db_session.scalars(select(ErrorApp).order_by(ErrorApp.id)).all()
    assert len(filas) == 2
    permiso = filas[0]
    assert permiso.origen == "backend"
    assert permiso.componente == "http"
    assert permiso.severidad == "warning"
    assert permiso.codigo_http == 403
    assert permiso.codigo_error == "forbidden"
    assert permiso.tipo == "permission_denied"
    assert permiso.mensaje == "Permiso denegado"
    assert permiso.ruta == "/prohibido-observabilidad"
    faltante = filas[1]
    assert faltante.severidad == "warning"
    assert faltante.codigo_http == 404
    assert faltante.codigo_error == "not_found"
    assert faltante.tipo == "not_found"
    assert faltante.ruta == "/no-encontrado-observabilidad"


def test_filtros_estadisticas_y_detalle_ampliado(
    client: TestClient, db_session: Session, mundo: dict[str, Any]
) -> None:
    admin = mundo["admin"]
    institucion = mundo["institucion"]
    ahora = datetime.now(UTC)
    principal = registrar_error(
        db_session,
        origen="backend",
        mensaje="Fallo de filtro observable",
        tipo="RuntimeError",
        ruta="/trabajos",
        severidad="error",
        componente="worker",
        codigo_http=500,
        codigo_error="fallo_manejador",
        version_app="0.1.0",
        usuario_id=admin.id,
        institucion_id=institucion.id,
        rol="admin",
        contexto={"trabajo_id": "trabajo-1"},
    )
    aviso = registrar_error(
        db_session,
        origen="frontend",
        mensaje="Aviso de cupo agotado",
        tipo="RateLimit",
        ruta="/medico/casos",
        severidad="warning",
        componente="api",
        codigo_http=429,
        codigo_error="rate_limited",
    )
    antiguo = registrar_error(
        db_session,
        origen="backend",
        mensaje="Error antiguo",
        tipo="Timeout",
        ruta="/reportes",
        severidad="error",
        componente="api",
    )
    antiguo.ocurrido_en = ahora - timedelta(days=10)
    db_session.commit()
    entrar(client, admin.email)

    listado = client.get(
        "/observabilidad/errores",
        params={
            "q": "filtro",
            "severidad": "error",
            "componente": "worker",
            "desde": (ahora - timedelta(hours=1)).isoformat(),
            "hasta": (ahora + timedelta(hours=1)).isoformat(),
        },
    )
    assert listado.status_code == 200, listado.text
    datos = listado.json()
    assert datos["total"] == 1
    grupo = datos["items"][0]
    assert grupo["huella"] == principal.huella
    assert grupo["severidad"] == "error"
    assert grupo["componente"] == "worker"
    assert grupo["codigo_http"] == 500
    assert grupo["codigo_error"] == "fallo_manejador"

    por_ruta = client.get("/observabilidad/errores", params={"q": "/medico"})
    assert por_ruta.status_code == 200
    assert por_ruta.json()["total"] == 1
    assert por_ruta.json()["items"][0]["huella"] == aviso.huella

    estadisticas = client.get("/observabilidad/errores/estadisticas")
    assert estadisticas.status_code == 200, estadisticas.text
    resumen = estadisticas.json()
    assert resumen["pendientes"] == 3
    assert resumen["resueltos"] == 0
    assert resumen["ocurrencias_24h"] == 2
    assert resumen["ocurrencias_7d"] == 2
    assert resumen["ocurrencias_totales"] == 3
    assert len(resumen["por_dia"]) == 14
    assert any(item["total"] >= 1 for item in resumen["por_dia"])
    assert resumen["top_rutas"]
    assert resumen["top_tipos"]

    detalle = client.get(f"/observabilidad/errores/{principal.huella}")
    assert detalle.status_code == 200, detalle.text
    cuerpo = detalle.json()
    assert cuerpo["usuario_nombre"] == "admin"
    assert cuerpo["contexto"] == {"trabajo_id": "trabajo-1"}
    assert cuerpo["version_app"] == "0.1.0"
    assert cuerpo["ultimas_ocurrencias"][0]["usuario_nombre"] == "admin"

    assert client.post(f"/observabilidad/errores/{aviso.huella}/resolver").status_code == 200
    resueltas = client.get("/observabilidad/errores/estadisticas").json()
    assert resueltas["pendientes"] == 2
    assert resueltas["resueltos"] == 1


def test_fabrica_de_errores_de_la_app_devuelve_sesion() -> None:
    from app.main import create_app

    app = create_app()
    sesion = app.state.error_session_factory()
    assert isinstance(sesion, Session)
    sesion.close()


def test_worker_registra_trabajo_sin_manejador(db_session: Session, test_engine) -> None:
    from app.jobs.queue import encolar
    from app.jobs.worker import procesar_una

    trabajo = encolar(db_session, "tipo-desconocido", {"x": 1})
    fabrica = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    procesar_una(db_session, {}, error_session_factory=fabrica)
    db_session.expire_all()
    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.origen == "backend"
    assert fila.componente == "worker"
    assert fila.severidad == "warning"
    assert fila.codigo_error == "sin_manejador"
    assert fila.contexto == {
        "trabajo_id": str(trabajo.id),
        "trabajo_tipo": "tipo-desconocido",
        "intentos": 0,
    }
    assert "tipo-desconocido" in fila.mensaje


def test_worker_registra_fallo_con_contexto(db_session: Session, test_engine) -> None:
    from app.jobs.queue import encolar
    from app.jobs.worker import procesar_una

    trabajo = encolar(db_session, "inferencia", {"imagen_id": "x"}, max_intentos=2)

    def roto(_trabajo):
        raise RuntimeError("fallo sintético del worker")

    fabrica = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    procesar_una(db_session, {"inferencia": roto}, error_session_factory=fabrica)
    db_session.expire_all()

    fila = db_session.scalars(select(ErrorApp)).one()
    assert fila.origen == "backend"
    assert fila.componente == "worker"
    assert fila.severidad == "error"
    assert fila.tipo == "RuntimeError"
    assert fila.codigo_error == "fallo_manejador"
    assert fila.contexto == {
        "trabajo_id": str(trabajo.id),
        "trabajo_tipo": "inferencia",
        "intentos": 0,
    }
    assert "fallo sintético del worker" in fila.mensaje
