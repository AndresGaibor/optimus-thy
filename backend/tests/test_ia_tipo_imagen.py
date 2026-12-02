"""El cliente de IA declara el tipo real de la imagen (el servicio rechaza el genérico)."""

from __future__ import annotations

import httpx
import pytest

from app.ia.cliente import ClienteIA, tipo_de_imagen


@pytest.mark.parametrize(
    ("contenido", "esperado"),
    [
        (b"\x89PNG\r\n\x1a\n" + b"0" * 8, "image/png"),
        (b"\xff\xd8\xff\xe0" + b"0" * 8, "image/jpeg"),
        (b"BM" + b"0" * 8, "image/bmp"),
        (b"RIFF\x00\x00\x00\x00WEBPVP8 ", "image/webp"),
        (b"no es una imagen", "application/octet-stream"),
    ],
)
def test_tipo_segun_la_firma(contenido: bytes, esperado: str) -> None:
    assert tipo_de_imagen(contenido) == esperado


def test_inferir_envia_el_tipo_de_la_imagen() -> None:
    recibido: list[bytes] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        recibido.append(peticion.read())
        return httpx.Response(422, json={"code": "imagen_invalida"})

    cliente = ClienteIA("http://ia:8002", transporte=httpx.MockTransport(responder))
    with pytest.raises(Exception, match="rechazó"):
        cliente.inferir(b"\x89PNG\r\n\x1a\n" + b"0" * 8, nombre="x.png")

    assert b"Content-Type: image/png" in recibido[0]
