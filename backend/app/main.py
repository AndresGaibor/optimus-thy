"""Punto de entrada de la API FastAPI."""

from __future__ import annotations

import logging
import threading
import time
import traceback
import uuid
from collections.abc import Awaitable, Callable
from typing import Final

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from app.api.alertas import router as alertas_router
from app.api.auditoria import router as auditoria_router
from app.api.cohortes import router as cohortes_router
from app.api.consentimientos import router as consentimientos_router
from app.api.correo import router as correo_router
from app.api.cronologia import router as cronologia_router
from app.api.datasets import router as datasets_router
from app.api.decisiones import router as decisiones_router
from app.api.fichas import router as fichas_router
from app.api.imagenes import router as imagenes_router
from app.api.instituciones import router as instituciones_router
from app.api.metricas import router as metricas_router
from app.api.modelos_ia import router as modelos_ia_router
from app.api.observabilidad import router as observabilidad_router
from app.api.pacientes import router as pacientes_router
from app.api.predicciones import router as predicciones_router
from app.api.reportes import router as reportes_router
from app.api.resultados import router as resultados_router
from app.api.roles import router as roles_router
from app.api.solicitudes_derechos import router as solicitudes_derechos_router
from app.api.trabajos import router as trabajos_router
from app.api.usuarios import router as usuarios_router
from app.auth.errors import CambioPasswordRequerido, NoAutenticado, Prohibido
from app.auth.routes import router as auth_router
from app.config import get_settings
from app.db import get_session_factory
from app.logging import configure_logging
from app.observabilidad.service import registrar_error_seguro
from app.schemas import Health
from app.security.limites import (
    ESTADO_LIMITE_GLOBAL,
    ESTADO_SEMAFORO_BUSQUEDA_IDENTIDAD,
    RUTAS_SIN_LIMITE,
    LimiteExcedido,
    VentanaDeslizante,
    clave_de_peticion,
    obtener_limite,
)

logger = logging.getLogger("optimus_thy")

CABECERAS_SEGURIDAD: Final[dict[str, str]] = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
}
"""Cabeceras de toda respuesta de la API, salvo la documentación interactiva."""

_RUTAS_SIN_CABECERAS_ESTRICTAS: Final[frozenset[str]] = frozenset(
    {"/docs", "/openapi.json", "/redoc"}
)
"""Swagger necesita cargar su propio JavaScript; no se le impone la CSP estricta."""


def _get_request_id(request: Request) -> str:
    return str(getattr(request.state, "request_id", "-"))


def _persistir_error_backend(request: Request, exc: Exception, request_id: str) -> None:
    """Guarda la excepción no controlada sin alterar nunca la respuesta 500."""
    traza = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    fabrica = getattr(request.app.state, "error_session_factory", None) or get_session_factory()
    registrar_error_seguro(
        fabrica,
        origen="backend",
        mensaje=str(exc) or type(exc).__name__,
        tipo=type(exc).__name__,
        traza=traza,
        ruta=request.url.path,
        metodo=request.method,
        request_id=request_id,
        usuario_id=getattr(request.state, "usuario_id", None),
        institucion_id=getattr(request.state, "institucion_id", None),
        rol=getattr(request.state, "rol", None),
        user_agent=request.headers.get("user-agent"),
        severidad="error",
        componente="api",
        codigo_http=500,
        codigo_error="internal_error",
        version_app=get_settings().app_version,
    )


_MENSAJES_HTTP_4XX: Final[dict[int, tuple[str, str]]] = {
    400: ("bad_request", "Solicitud inválida"),
    403: ("forbidden", "Permiso denegado"),
    404: ("not_found", "Recurso no encontrado"),
    405: ("method_not_allowed", "Método no permitido"),
    409: ("conflict", "Conflicto con el estado actual"),
    413: ("payload_too_large", "Contenido demasiado grande"),
    415: ("unsupported_media_type", "Tipo de contenido no permitido"),
    422: ("validation_error", "Datos de entrada inválidos"),
    429: ("rate_limited", "Demasiadas peticiones"),
}


def _captura_http(request: Request, response: Response) -> dict[str, object] | None:
    """Decide si una respuesta HTTP debe registrarse y con qué datos.

    El middleware de Starlette entrega un flujo de respuesta, no el cuerpo ya
    serializado; los códigos estables conocidos se derivan del estado HTTP.
    Los 401 quedan fuera a propósito: son el flujo normal de sesión ausente.
    """
    status_code = response.status_code
    ruta = request.url.path
    if status_code >= 500:
        if getattr(request.state, "error_persistido", False):
            return None
        return {
            "severidad": "error",
            "componente": "http",
            "tipo": f"HTTP{status_code}",
            "mensaje": f"Respuesta HTTP {status_code}",
            "codigo_http": status_code,
            "codigo_error": None,
        }
    if ruta == "/observabilidad/errores" or ruta.startswith("/observabilidad/errores/"):
        return None
    if status_code == status.HTTP_401_UNAUTHORIZED:
        return None
    if 400 <= status_code < 500:
        clave, mensaje = _MENSAJES_HTTP_4XX.get(
            status_code, ("http_error", f"Respuesta HTTP {status_code}")
        )
        tipo = getattr(request.state, "error_tipo", None) or clave
        codigo_error = getattr(request.state, "error_codigo", None) or clave
        mensaje_final = getattr(request.state, "error_mensaje", None) or mensaje
        return {
            "severidad": "warning",
            "componente": "http",
            "tipo": str(tipo),
            "mensaje": str(mensaje_final),
            "codigo_http": status_code,
            "codigo_error": str(codigo_error),
        }
    return None


def _persistir_error_http(request: Request, response: Response, request_id: str) -> None:
    """Registra respuestas 5xx y 4xx anómalas sin alterar nunca la respuesta."""
    motivo = _captura_http(request, response)
    if motivo is None:
        return
    fabrica = getattr(request.app.state, "error_session_factory", None) or get_session_factory()
    registrar_error_seguro(
        fabrica,
        origen="backend",
        ruta=request.url.path,
        metodo=request.method,
        request_id=request_id,
        usuario_id=getattr(request.state, "usuario_id", None),
        institucion_id=getattr(request.state, "institucion_id", None),
        rol=getattr(request.state, "rol", None),
        user_agent=request.headers.get("user-agent"),
        version_app=get_settings().app_version,
        **motivo,
    )


def _respuesta_limite(request: Request, segundos_reintento: int) -> JSONResponse:
    """429 con el sobre de error habitual y el tiempo de espera."""
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={
            "error": {
                "code": "rate_limited",
                "message": "Demasiadas peticiones. Espera unos segundos y vuelve a intentarlo.",
            },
            "request_id": _get_request_id(request),
        },
        headers={"Retry-After": str(max(1, segundos_reintento))},
    )


def create_app() -> FastAPI:
    """Construye y configura la aplicación FastAPI."""
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="OPTIMUS-THY API",
        version="0.1.0",
        docs_url="/docs",
        redoc_url=None,
    )
    app.state.error_session_factory = get_session_factory()
    # El estado del límite es de esta instancia, no de un global de módulo.
    app.state.limite_global = VentanaDeslizante(settings.rate_limit_por_minuto)
    app.state.limite_inferencia = VentanaDeslizante(settings.inferencia_por_minuto)
    app.state.limite_busqueda_identidad = VentanaDeslizante(settings.busqueda_identidad_por_minuto)

    setattr(
        app.state,
        ESTADO_SEMAFORO_BUSQUEDA_IDENTIDAD,
        (
            threading.BoundedSemaphore(settings.busqueda_identidad_concurrentes)
            if settings.busqueda_identidad_concurrentes > 0
            else None
        ),
    )

    @app.middleware("http")
    async def origin_middleware(
        request: Request, call_next: Callable[[Request], Awaitable[JSONResponse]]
    ) -> JSONResponse:
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            origin = request.headers.get("origin")
            if origin is not None:
                normalized = origin.strip().rstrip("/")
                if normalized not in get_settings().allowed_origins_set:
                    request.state.error_tipo = "origin_forbidden"
                    request.state.error_codigo = "origin_forbidden"
                    request.state.error_mensaje = "El origen de la solicitud no está permitido"
                    return JSONResponse(
                        status_code=status.HTTP_403_FORBIDDEN,
                        content={
                            "error": {
                                "code": "origin_forbidden",
                                "message": "El origen de la solicitud no está permitido.",
                            },
                            "request_id": _get_request_id(request),
                        },
                    )
        return await call_next(request)

    @app.middleware("http")
    async def rate_limit_middleware(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        """Cupo global por sesión o cliente; ``0`` lo desactiva (HT-082)."""
        if settings.rate_limit_por_minuto <= 0 or request.url.path in RUTAS_SIN_LIMITE:
            return await call_next(request)
        limite = obtener_limite(request.app, ESTADO_LIMITE_GLOBAL)
        clave = clave_de_peticion(request, settings.session_cookie_name)
        permitido, segundos = limite.permitir(clave)
        if not permitido:
            return _respuesta_limite(request, segundos)
        return await call_next(request)

    @app.middleware("http")
    async def security_headers_middleware(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        """Endurece las respuestas de la API; la documentación queda fuera."""
        response = await call_next(request)
        if request.url.path not in _RUTAS_SIN_CABECERAS_ESTRICTAS:
            for nombre, valor in CABECERAS_SEGURIDAD.items():
                response.headers.setdefault(nombre, valor)
        return response

    @app.middleware("http")
    async def logging_middleware(
        request: Request, call_next: Callable[[Request], Awaitable[JSONResponse]]
    ) -> JSONResponse:
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        request.state.request_id = request_id
        start = time.perf_counter()
        response: JSONResponse | None = None
        status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        try:
            response = await call_next(request)
            status_code = response.status_code
            if _captura_http(request, response) is not None:
                await run_in_threadpool(_persistir_error_http, request, response, request_id)
            return response
        finally:
            duration_ms = round((time.perf_counter() - start) * 1000, 2)
            datos_log = {
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": status_code,
                "duration_ms": duration_ms,
            }
            if status_code >= status.HTTP_500_INTERNAL_SERVER_ERROR:
                logger.error("request_error", extra=datos_log)
            elif status_code >= status.HTTP_400_BAD_REQUEST:
                logger.warning("request_client_error", extra=datos_log)
            else:
                logger.info("request", extra=datos_log)
            if response is not None:
                response.headers["X-Request-ID"] = request_id
                # La API devuelve datos de sesión o clínicos: nunca se cachean
                # (HU-002: al volver atrás no se ven datos).
                response.headers.setdefault("Cache-Control", "no-store")

    @app.get(
        "/health",
        response_model=Health,
        operation_id="health",
        summary="Chequeo de salud",
        responses={200: {"description": "Servicio operativo"}},
    )
    async def health() -> Health:
        return Health(status="ok")

    app.include_router(cronologia_router)
    app.include_router(fichas_router)
    app.include_router(auditoria_router)
    app.include_router(alertas_router)
    app.include_router(pacientes_router)
    app.include_router(roles_router)
    app.include_router(usuarios_router)
    app.include_router(instituciones_router)
    app.include_router(trabajos_router)
    app.include_router(imagenes_router)
    app.include_router(consentimientos_router)
    app.include_router(resultados_router)
    app.include_router(predicciones_router)
    app.include_router(metricas_router)
    app.include_router(decisiones_router)
    app.include_router(datasets_router)
    app.include_router(cohortes_router)
    app.include_router(reportes_router)
    app.include_router(modelos_ia_router)
    app.include_router(auth_router)
    app.include_router(correo_router)
    app.include_router(solicitudes_derechos_router)
    app.include_router(observabilidad_router)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        logger.warning(
            "validation_error",
            extra={
                "request_id": _get_request_id(request),
                "method": request.method,
                "path": request.url.path,
                "errors_count": len(exc.errors()),
            },
        )
        request.state.error_tipo = "validation_error"
        request.state.error_codigo = "validation_error"
        request.state.error_mensaje = "Datos de entrada inválidos"
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": {
                    "code": "validation_error",
                    "message": "Datos de entrada inválidos",
                },
                "request_id": _get_request_id(request),
            },
        )

    @app.exception_handler(NoAutenticado)
    async def no_autenticado_handler(request: Request, exc: NoAutenticado) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={
                "error": {"code": "unauthorized", "message": "No autenticado"},
                "request_id": _get_request_id(request),
            },
        )

    @app.exception_handler(Prohibido)
    async def prohibido_handler(request: Request, exc: Prohibido) -> JSONResponse:
        request.state.error_tipo = "permission_denied"
        request.state.error_codigo = "forbidden"
        request.state.error_mensaje = "Permiso denegado"
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content={
                "error": {"code": "forbidden", "message": "Prohibido"},
                "request_id": _get_request_id(request),
            },
        )

    @app.exception_handler(CambioPasswordRequerido)
    async def cambio_password_requerido_handler(
        request: Request, exc: CambioPasswordRequerido
    ) -> JSONResponse:
        request.state.error_tipo = "password_change_required"
        request.state.error_codigo = "password_change_required"
        request.state.error_mensaje = "Cambio de contraseña obligatorio"
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content={
                "error": {
                    "code": "password_change_required",
                    "message": "Debes cambiar tu contraseña antes de continuar.",
                },
                "request_id": _get_request_id(request),
            },
        )

    @app.exception_handler(LimiteExcedido)
    async def limite_excedido_handler(request: Request, exc: LimiteExcedido) -> JSONResponse:
        return _respuesta_limite(request, exc.segundos_reintento)

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        # Detalle completo solo en el log del servidor; el cliente ve mensaje genérico.
        request_id = _get_request_id(request)
        logger.exception(
            "unhandled_exception",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
            },
        )
        await run_in_threadpool(_persistir_error_backend, request, exc, request_id)
        request.state.error_persistido = True
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {"code": "internal_error", "message": "Error interno"},
                "request_id": _get_request_id(request),
            },
        )

    return app


app = create_app()
