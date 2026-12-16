"""Registro y saneo de errores inesperados (observabilidad operativa)."""

from __future__ import annotations

import hashlib
import logging
import re
import uuid
from collections.abc import Callable
from typing import Final

from sqlalchemy.orm import Session

from app.models.observabilidad import ErrorApp

logger = logging.getLogger("optimus_thy")

ORIGENES: Final[frozenset[str]] = frozenset({"backend", "frontend"})
MAX_MENSAJE: Final = 500
MAX_TIPO: Final = 128
MAX_TRAZA: Final = 4000
MAX_RUTA: Final = 255
MAX_METODO: Final = 8
MAX_REQUEST_ID: Final = 64
MAX_USER_AGENT: Final = 255

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_UUID_RE = re.compile(
    r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b"
)
_QUERY_RE = re.compile(r"\?[^\s\"'<>)]+")
_TOKEN_RE = re.compile(
    r"(?i)\b(bearer|token|authorization|password|contraseña|secret|api[_-]?key)\b"
    r"\s*[:=]?\s*([^\s,;]+)"
)
_DIGITOS_RE = re.compile(r"\b\d{7,}\b")
_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _recortar(texto: str, limite: int) -> str:
    return texto if len(texto) <= limite else texto[:limite]


def sanear_texto(valor: str | None, limite: int) -> str | None:
    """Redacta datos sensibles, quita controles y recorta el texto."""
    if valor is None:
        return None
    texto = _CONTROL_RE.sub("", str(valor))
    texto = _EMAIL_RE.sub("[email]", texto)
    texto = _QUERY_RE.sub("?[consulta]", texto)
    texto = _TOKEN_RE.sub(lambda coincidencia: f"{coincidencia.group(1)}=[redactado]", texto)
    texto = _UUID_RE.sub(":id", texto)
    texto = _DIGITOS_RE.sub("[digitos]", texto)
    texto = texto.strip()
    if not texto:
        return None
    return _recortar(texto, limite)


def normalizar_ruta(ruta: str | None) -> str | None:
    """Deja solo la ruta, sin query/fragmento y con identificadores dinámicos."""
    if ruta is None:
        return None
    texto = _CONTROL_RE.sub("", str(ruta)).strip()
    if not texto:
        return None
    texto = texto.split("?", 1)[0].split("#", 1)[0]
    if not texto.startswith("/"):
        texto = "/" + texto
    texto = _UUID_RE.sub(":id", texto)
    return _recortar(texto, MAX_RUTA)


def calcular_huella(origen: str, tipo: str | None, mensaje: str, ruta: str | None) -> str:
    base = "|".join(
        (
            origen,
            (tipo or "").strip().lower(),
            normalizar_espacios(mensaje),
            ruta or "",
        )
    )
    return hashlib.sha256(base.encode("utf-8")).hexdigest()


def normalizar_espacios(texto: str) -> str:
    return " ".join(texto.split())


def registrar_error(
    db: Session,
    *,
    origen: str,
    mensaje: str,
    tipo: str | None = None,
    traza: str | None = None,
    ruta: str | None = None,
    metodo: str | None = None,
    request_id: str | None = None,
    usuario_id: uuid.UUID | None = None,
    institucion_id: uuid.UUID | None = None,
    rol: str | None = None,
    user_agent: str | None = None,
) -> ErrorApp:
    """Valida, sanea y añade una ocurrencia a la sesión (sin confirmar)."""
    if origen not in ORIGENES:
        raise ValueError(f"Origen de error no permitido: {origen}")
    mensaje_limpio = sanear_texto(mensaje, MAX_MENSAJE) or "Error sin mensaje"
    tipo_limpio = sanear_texto(tipo, MAX_TIPO)
    ruta_limpia = normalizar_ruta(ruta)
    fila = ErrorApp(
        origen=origen,
        huella=calcular_huella(origen, tipo_limpio, mensaje_limpio, ruta_limpia),
        tipo=tipo_limpio,
        mensaje=mensaje_limpio,
        traza=sanear_texto(traza, MAX_TRAZA),
        ruta=ruta_limpia,
        metodo=sanear_texto(metodo, MAX_METODO),
        request_id=sanear_texto(request_id, MAX_REQUEST_ID),
        usuario_id=usuario_id,
        institucion_id=institucion_id,
        rol=sanear_texto(rol, 64),
        user_agent=sanear_texto(user_agent, MAX_USER_AGENT),
    )
    db.add(fila)
    return fila


def registrar_error_seguro(
    session_factory: Callable[[], Session],
    **datos: object,
) -> ErrorApp | None:
    """Persiste en su propia sesión y nunca propaga fallos de persistencia."""
    try:
        with session_factory() as db:
            fila = registrar_error(db, **datos)  # type: ignore[arg-type]
            db.commit()
            return fila
    except Exception as exc:
        logger.error(
            "no_se_pudo_registrar_error",
            extra={"error_type": type(exc).__name__},
        )
        return None
