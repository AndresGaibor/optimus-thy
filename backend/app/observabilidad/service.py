"""Registro y saneo de errores inesperados (observabilidad operativa)."""

from __future__ import annotations

import hashlib
import json
import logging
import re
import uuid
from collections.abc import Callable
from typing import Any, Final

from sqlalchemy.orm import Session

from app.models.observabilidad import ErrorApp

logger = logging.getLogger("optimus_thy")

ORIGENES: Final[frozenset[str]] = frozenset({"backend", "frontend"})
SEVERIDADES: Final[frozenset[str]] = frozenset({"error", "warning"})
MAX_MENSAJE: Final = 500
MAX_TIPO: Final = 128
MAX_TRAZA: Final = 4000
MAX_RUTA: Final = 255
MAX_METODO: Final = 8
MAX_REQUEST_ID: Final = 64
MAX_USER_AGENT: Final = 255
MAX_COMPONENTE: Final = 32
MAX_CODIGO_ERROR: Final = 128
MAX_VERSION: Final = 64
MAX_CONTEXTO = 2000
_MAX_CONTEXTO_PROFUNDIDAD = 2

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
_CLAVE_CONTEXTO_RE = re.compile(r"[^a-zA-Z0-9_.-]")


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


def normalizar_espacios(texto: str) -> str:
    return " ".join(texto.split())


def calcular_huella(
    origen: str,
    tipo: str | None,
    mensaje: str,
    ruta: str | None,
    componente: str | None = None,
) -> str:
    base = "|".join(
        (
            origen,
            (tipo or "").strip().lower(),
            normalizar_espacios(mensaje),
            ruta or "",
        )
    )
    if componente:
        base = f"{base}|{componente.strip().lower()}"
    return hashlib.sha256(base.encode("utf-8")).hexdigest()


def _sanear_texto_contexto(valor: str) -> str | None:
    """Sanea texto de contexto conservando UUID técnicos para depuración."""
    texto = _CONTROL_RE.sub("", valor)
    uuid_tecnicos: list[str] = []

    def _guardar_uuid(coincidencia: re.Match[str]) -> str:
        uuid_tecnicos.append(coincidencia.group(0))
        return f"__uuid_{len(uuid_tecnicos) - 1}__"

    texto = _UUID_RE.sub(_guardar_uuid, texto)
    texto = _EMAIL_RE.sub("[email]", texto)
    texto = _QUERY_RE.sub("?[consulta]", texto)
    texto = _TOKEN_RE.sub(lambda coincidencia: f"{coincidencia.group(1)}=[redactado]", texto)
    texto = _DIGITOS_RE.sub("[digitos]", texto)
    for indice, uuid_tecnico in enumerate(uuid_tecnicos):
        texto = texto.replace(f"__uuid_{indice}__", uuid_tecnico)
    texto = texto.strip()
    return _recortar(texto, 300) if texto else None


def _sanear_contexto_valor(valor: Any, profundidad: int) -> Any:
    if valor is None or isinstance(valor, (bool, int, float)):
        return valor
    if isinstance(valor, str):
        return _sanear_texto_contexto(valor)
    if profundidad >= _MAX_CONTEXTO_PROFUNDIDAD:
        return None
    if isinstance(valor, dict):
        limpio: dict[str, Any] = {}
        for clave, item in list(valor.items())[:20]:
            nombre = _CLAVE_CONTEXTO_RE.sub("_", str(clave))[:40]
            if not nombre:
                continue
            convertido = _sanear_contexto_valor(item, profundidad + 1)
            if convertido is not None:
                limpio[nombre] = convertido
        return limpio
    if isinstance(valor, (list, tuple)):
        return [
            convertido
            for item in list(valor)[:20]
            if (convertido := _sanear_contexto_valor(item, profundidad + 1)) is not None
        ]
    return _sanear_texto_contexto(str(valor))


def sanear_contexto(valor: dict[str, Any] | None) -> dict[str, Any] | None:
    """Contexto JSON acotado, sin secretos ni datos clínicos, o ``None`` si no cabe."""
    if not valor:
        return None
    limpio = _sanear_contexto_valor(valor, 0)
    if not isinstance(limpio, dict) or not limpio:
        return None
    serializado = json.dumps(limpio, ensure_ascii=False, separators=(",", ":"))
    if len(serializado) > MAX_CONTEXTO:
        return None
    return limpio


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
    severidad: str = "error",
    componente: str | None = None,
    codigo_http: int | None = None,
    codigo_error: str | None = None,
    version_app: str | None = None,
    contexto: dict[str, Any] | None = None,
) -> ErrorApp:
    """Valida, sanea y añade una ocurrencia a la sesión (sin confirmar)."""
    if origen not in ORIGENES:
        raise ValueError(f"Origen de error no permitido: {origen}")
    if severidad not in SEVERIDADES:
        raise ValueError(f"Severidad de error no permitida: {severidad}")
    mensaje_limpio = sanear_texto(mensaje, MAX_MENSAJE) or "Error sin mensaje"
    tipo_limpio = sanear_texto(tipo, MAX_TIPO)
    ruta_limpia = normalizar_ruta(ruta)
    componente_limpio = sanear_texto(componente, MAX_COMPONENTE)
    fila = ErrorApp(
        origen=origen,
        huella=calcular_huella(origen, tipo_limpio, mensaje_limpio, ruta_limpia, componente_limpio),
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
        severidad=severidad,
        componente=componente_limpio,
        codigo_http=codigo_http,
        codigo_error=sanear_texto(codigo_error, MAX_CODIGO_ERROR),
        version_app=sanear_texto(version_app, MAX_VERSION),
        contexto=sanear_contexto(contexto),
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
