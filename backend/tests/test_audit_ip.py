"""Resolución de la dirección del cliente en la bitácora (spec auditoria).

El dominio se sirve por Cloudflare Tunnel y nginx; la conexión que ve la API es siempre de un
proxy local. Estos casos fijan qué cabecera manda y cuándo se ignora por venir de un par no
confiable.
"""

from __future__ import annotations

import pytest
from starlette.requests import Request

from app.audit.http import _ip


def _peticion(par: str | None, cabeceras: dict[str, str] | None = None) -> Request:
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "headers": [
            (clave.lower().encode("latin-1"), valor.encode("latin-1"))
            for clave, valor in (cabeceras or {}).items()
        ],
        "client": (par, 43210) if par is not None else None,
        "server": ("testserver", 80),
        "scheme": "http",
    }
    return Request(scope)


@pytest.mark.parametrize(
    ("par", "cabeceras", "esperada"),
    [
        # Cloudflare reescribe la cabecera con la IP del visitante.
        (
            "172.28.0.1",
            {"cf-connecting-ip": "190.15.20.30", "x-forwarded-for": "190.15.20.30, 127.0.0.1"},
            "190.15.20.30",
        ),
        # IPv6 del visitante.
        (
            "172.28.0.1",
            {"cf-connecting-ip": "2800:484:1a3f:2b00::7"},
            "2800:484:1a3f:2b00::7",
        ),
        # Sin Cloudflare: nginx deja la IP en X-Real-IP.
        (
            "127.0.0.1",
            {"x-real-ip": "200.12.34.56", "x-forwarded-for": "200.12.34.56, 127.0.0.1"},
            "200.12.34.56",
        ),
        # Cadena de proxies: se descarta el salto interno de la derecha.
        (
            "172.28.0.1",
            {"x-forwarded-for": "200.12.34.56, 172.28.0.5"},
            "200.12.34.56",
        ),
        # Una cabecera falsificada a la izquierda no gana a la IP que añadió el proxy.
        (
            "172.28.0.1",
            {"x-forwarded-for": "1.2.3.4, 200.12.34.56, 172.28.0.5"},
            "200.12.34.56",
        ),
        # Red local: si todos los saltos son privados, manda el más antiguo.
        (
            "172.28.0.1",
            {"x-forwarded-for": "192.168.1.50, 172.28.0.5"},
            "192.168.1.50",
        ),
        # Un par público no es un proxy confiable: se ignoran sus cabeceras.
        (
            "8.8.8.8",
            {"cf-connecting-ip": "1.2.3.4", "x-real-ip": "1.2.3.4", "x-forwarded-for": "1.2.3.4"},
            "8.8.8.8",
        ),
        # Cabecera inválida: se cae a la dirección de la conexión.
        ("172.28.0.1", {"cf-connecting-ip": "desconocida"}, "172.28.0.1"),
        # X-Real-IP en bucle local no aporta nada; se usa la cadena.
        (
            "127.0.0.1",
            {"x-real-ip": "127.0.0.1", "x-forwarded-for": "200.12.34.56, 127.0.0.1"},
            "200.12.34.56",
        ),
        # Sin cabeceras, se conserva la conexión.
        ("127.0.0.1", None, "127.0.0.1"),
    ],
)
def test_resuelve_la_ip_del_cliente(
    par: str | None, cabeceras: dict[str, str] | None, esperada: str
) -> None:
    assert _ip(_peticion(par, cabeceras)) == esperada


def test_sin_conexion_no_inventa_direccion() -> None:
    assert _ip(_peticion(None, {"cf-connecting-ip": "190.15.20.30"})) is None
