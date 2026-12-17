"""Utilidades de hashing de contraseñas con Argon2."""

from __future__ import annotations

import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHash, VerifyMismatchError

_ph = PasswordHasher()

# RS-ACC-01: longitud mínima y rechazo de contraseñas filtradas.
MINIMO_CARACTERES = 12
_LONGITUD_TEMPORAL = 16
_MAYUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ"
_MINUSCULAS = "abcdefghijkmnopqrstuvwxyz"
_DIGITOS = "23456789"
_SIMBOLOS = "!@#$%&*+-_="

# Subconjunto local de las contraseñas más repetidas en filtraciones públicas.
# Se normaliza a minúsculas y sin espacios exteriores antes de comparar.
_CLAVES_FILTRADAS = frozenset(
    {
        "123456789012",
        "1234567890123",
        "abc123456789",
        "administrador",
        "contraseña123",
        "dragon123456",
        "football1234",
        "iloveyou1234",
        "monkey123456",
        "password1234",
        "qwertyuiop12",
        "superman1234",
        "welcome12345",
    }
)


# Hash válido calculado al importar: verificar contra él cuesta lo mismo que un
# hash real, así el tiempo de respuesta no revela si el correo existe.
_DUMMY_HASH = _ph.hash("contraseña-ficticia-no-usar")


def validar_politica_password(password: str) -> tuple[str, str] | None:
    """Devuelve ``(codigo, mensaje)`` si la contraseña no cumple; si cumple, ``None``."""
    if len(password) < MINIMO_CARACTERES:
        return (
            "password_corta",
            f"La contraseña debe tener al menos {MINIMO_CARACTERES} caracteres.",
        )
    if password.casefold().strip() in _CLAVES_FILTRADAS:
        return (
            "password_filtrada",
            "Esa contraseña aparece en listas de contraseñas filtradas. Elige otra.",
        )
    return None


def generar_password_temporal() -> str:
    """Genera una contraseña aleatoria de 16 caracteres que cumple RS-ACC-01."""
    todos = _MAYUSCULAS + _MINUSCULAS + _DIGITOS + _SIMBOLOS
    caracteres = [
        secrets.choice(_MAYUSCULAS),
        secrets.choice(_MINUSCULAS),
        secrets.choice(_DIGITOS),
        secrets.choice(_SIMBOLOS),
    ]
    caracteres.extend(secrets.choice(todos) for _ in range(_LONGITUD_TEMPORAL - len(caracteres)))
    secrets.SystemRandom().shuffle(caracteres)
    return "".join(caracteres)


def hash_password(correo: str, password: str) -> str:
    """Genera un hash Argon2 para la contraseña proporcionada."""
    _ = correo
    return _ph.hash(password)


def verify_password(password: str, hash: str) -> tuple[bool, str | None]:
    """Verifica la contraseña frente al hash.

    Retorna (ok, new_hash) donde new_hash es None si no requiere rehash,
    o un nuevo hash si los parámetros han quedado obsoletos.
    """
    try:
        _ph.verify(hash, password)
    except VerifyMismatchError:
        return False, None
    except InvalidHash:
        return False, None

    if _ph.check_needs_rehash(hash):
        return True, _ph.hash(password)
    return True, None


def verify_dummy(password: str) -> None:
    """Gasta el mismo tiempo que una verificación real (usuario inexistente)."""
    verify_password(password, _DUMMY_HASH)
