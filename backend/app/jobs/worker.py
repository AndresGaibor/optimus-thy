"""Worker de la cola de trabajos."""

from __future__ import annotations

import argparse
import logging
import signal
import sys
import time
import traceback
from collections.abc import Callable
from typing import Any

from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_session_factory
from app.jobs.manejadores import manejar_inferencia
from app.jobs.queue import (
    marcar_completado,
    marcar_error,
    recuperar_vencidos,
    reservar_siguiente,
)
from app.logging import configure_logging
from app.models.trabajos import Trabajo
from app.observabilidad.service import registrar_error_seguro

logger = logging.getLogger("optimus_thy.jobs")

Manejadores = dict[str, Callable[[Trabajo], dict[str, Any]]]

#: Manejadores por tipo de trabajo.
MANEJADORES: Manejadores = {"inferencia": manejar_inferencia}


def procesar_una(
    db: Session,
    manejadores: Manejadores,
    error_session_factory: Callable[[], Session] | None = None,
) -> Trabajo | None:
    """Procesa un trabajo. Un fallo del manejador no tumba al worker."""
    fabrica = error_session_factory or get_session_factory()
    recuperar_vencidos(db, error_session_factory=fabrica)
    trabajo = reservar_siguiente(db)
    if trabajo is None:
        return None
    manejador = manejadores.get(trabajo.tipo)
    if manejador is None:
        logger.warning(
            "sin_manejador",
            extra={"trabajo_id": str(trabajo.id), "trabajo_tipo": trabajo.tipo},
        )
        registrar_error_seguro(
            fabrica,
            origen="backend",
            mensaje=f"No hay manejador para el tipo de trabajo «{trabajo.tipo}»",
            tipo="SinManejador",
            componente="worker",
            severidad="warning",
            codigo_error="sin_manejador",
            contexto={
                "trabajo_id": str(trabajo.id),
                "trabajo_tipo": trabajo.tipo,
                "intentos": trabajo.intentos,
            },
        )
        return marcar_error(db, trabajo, "sin_manejador")
    try:
        resultado = manejador(trabajo)
    except Exception as exc:
        # Los errores tipados no se arreglan al reintentar; agota intentos y
        # conserva el código estable para que el trabajo quede en error.
        logger.exception("fallo_manejador", extra={"trabajo_id": str(trabajo.id)})
        codigo = getattr(exc, "codigo", None)
        codigo_estable = codigo if isinstance(codigo, str) and codigo else None
        traza = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
        registrar_error_seguro(
            fabrica,
            origen="backend",
            mensaje=str(exc) or type(exc).__name__,
            tipo=type(exc).__name__,
            traza=traza,
            componente="worker",
            severidad="error",
            codigo_error=codigo_estable or "fallo_manejador",
            version_app=get_settings().app_version,
            contexto={
                "trabajo_id": str(trabajo.id),
                "trabajo_tipo": trabajo.tipo,
                "intentos": trabajo.intentos,
            },
        )
        if codigo_estable is not None:
            trabajo.intentos = max((trabajo.max_intentos or 3) - 1, trabajo.intentos or 0)
            return marcar_error(db, trabajo, codigo_estable)
        return marcar_error(db, trabajo, "fallo_manejador")
    return marcar_completado(db, trabajo, resultado)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--una-vez", action="store_true", help="procesa un trabajo y sale")
    parser.add_argument("--espera", type=float, default=2.0, help="segundos entre consultas")
    args = parser.parse_args()

    configure_logging(get_settings().log_level)
    factory = get_session_factory()
    detener = False

    def _parar(*_: object) -> None:
        nonlocal detener
        detener = True

    signal.signal(signal.SIGTERM, _parar)
    signal.signal(signal.SIGINT, _parar)

    while not detener:
        db = factory()
        try:
            procesado = procesar_una(db, MANEJADORES, error_session_factory=factory)
        finally:
            db.close()
        if args.una_vez:
            return 0
        if procesado is None:
            time.sleep(args.espera)
    return 0


if __name__ == "__main__":
    sys.exit(main())
