"""Semántica temporal institucional compartida por tablero y auditoría."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

#: Política explícita de esta instalación ecuatoriana. La base no guarda aún una
#: zona por institución; si se añade, este es el único punto a sustituir.
ZONA_HORARIA_INSTITUCIONAL = "America/Guayaquil"
ZONA_INSTITUCIONAL = ZoneInfo(ZONA_HORARIA_INSTITUCIONAL)


def inicio_dia_utc(fecha: date) -> datetime:
    """Medianoche local de ``fecha`` expresada en UTC."""
    return datetime.combine(fecha, time.min, tzinfo=ZONA_INSTITUCIONAL).astimezone(UTC)


def fin_dia_exclusivo_utc(fecha: date) -> datetime:
    """Inicio del día siguiente local, límite superior exclusivo en UTC."""
    return inicio_dia_utc(fecha + timedelta(days=1))
