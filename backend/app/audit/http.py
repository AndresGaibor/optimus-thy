"""Registro de eventos de auditoría desde las rutas HTTP (HT-030)."""

from __future__ import annotations

import ipaddress
import uuid
from collections.abc import Mapping
from typing import Final

from fastapi import Request
from sqlalchemy.orm import Session

from app.audit.actions import AuditAction, AuditModule, AuditObjectType
from app.audit.service import _MAX_AGENTE, AuditService, Detalle
from app.models.usuarios import Usuario

Direccion = ipaddress.IPv4Address | ipaddress.IPv6Address

#: Redes desde las que se aceptan las cabeceras de reenvío: el propio host y las
#: redes privadas donde viven el túnel y los contenedores. Un par público nunca
#: es un proxy confiable.
_REDES_DE_PROXY: Final[tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]] = (
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("100.64.0.0/10"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
)


def _direccion(valor: str | None) -> Direccion | None:
    """Convierte una dirección; devuelve ``None`` si el valor no es una IP."""
    if not valor:
        return None
    try:
        return ipaddress.ip_address(valor.strip())
    except ValueError:
        return None


def _es_proxy(direccion: Direccion) -> bool:
    return any(direccion in red for red in _REDES_DE_PROXY)


def _ip(request: Request) -> str | None:
    """Dirección del cliente, no la del túnel ni la del proxy.

    Cloudflare reescribe ``CF-Connecting-IP``; nginx aporta ``X-Real-IP`` y
    ``X-Forwarded-For``. Solo se confía en ellas cuando la conexión llega de un
    par privado: así una cabecera falsificada desde Internet no cambia la IP.
    """
    conexion = _direccion(request.client.host) if request.client else None
    if conexion is None:
        return None
    if not _es_proxy(conexion):
        return str(conexion)

    cloudflare = _direccion(request.headers.get("cf-connecting-ip"))
    if cloudflare is not None:
        return str(cloudflare)

    real = _direccion(request.headers.get("x-real-ip"))
    if real is not None and not real.is_loopback:
        return str(real)

    saltos = [
        direccion
        for parte in request.headers.get("x-forwarded-for", "").split(",")
        if (direccion := _direccion(parte)) is not None
    ]
    for salto in reversed(saltos):
        if salto == conexion or _es_proxy(salto):
            continue
        return str(salto)
    return str(saltos[0] if saltos else conexion)


def registrar(
    db: Session,
    request: Request,
    accion: AuditAction,
    modulo: AuditModule,
    *,
    usuario: Usuario | None = None,
    rol: str | None = None,
    tipo_objeto: AuditObjectType | None = None,
    objeto_id: uuid.UUID | None = None,
    detalles: Mapping[str, Detalle] | None = None,
) -> None:
    """Añade el evento y confirma; solo guarda códigos, nunca texto libre."""
    agente = request.headers.get("user-agent")
    AuditService(db).record(
        accion,
        modulo,
        usuario=usuario,
        rol=rol,
        tipo_objeto=tipo_objeto,
        objeto_id=objeto_id,
        ip=_ip(request),
        agente_usuario=agente[:_MAX_AGENTE] if agente else None,
        detalles=detalles,
    )
    db.commit()


def registrar_denegado(
    db: Session,
    request: Request,
    modulo: AuditModule,
    *,
    motivo: str,
    usuario: Usuario | None = None,
    rol: str | None = None,
) -> None:
    AuditService(db).record_denied(modulo, motivo=motivo, usuario=usuario, rol=rol, ip=_ip(request))
    db.commit()
