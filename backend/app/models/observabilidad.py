"""Modelo de errores operativos de la aplicación."""

from __future__ import annotations

import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class ErrorApp(Base):
    __tablename__ = "errores_app"
    __table_args__ = (
        sa.Index("ix_errores_app_huella_ocurrido", "huella", "ocurrido_en"),
        sa.Index("ix_errores_app_ocurrido_en", "ocurrido_en"),
        sa.Index("ix_errores_app_institucion_id", "institucion_id"),
        sa.Index("ix_errores_app_severidad_ocurrido", "severidad", "ocurrido_en"),
    )

    id: Mapped[int] = mapped_column(sa.BigInteger, sa.Identity(always=True), primary_key=True)
    ocurrido_en: Mapped[datetime] = mapped_column(
        sa.TIMESTAMP(timezone=True), nullable=False, server_default=sa.func.now()
    )
    origen: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    huella: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    tipo: Mapped[str | None] = mapped_column(sa.String(128))
    mensaje: Mapped[str] = mapped_column(sa.String(500), nullable=False)
    traza: Mapped[str | None] = mapped_column(sa.Text)
    ruta: Mapped[str | None] = mapped_column(sa.String(255))
    metodo: Mapped[str | None] = mapped_column(sa.String(8))
    request_id: Mapped[str | None] = mapped_column(sa.String(64))
    usuario_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("usuarios.id", ondelete="SET NULL"),
        index=True,
    )
    institucion_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("instituciones.id", ondelete="SET NULL"),
    )
    rol: Mapped[str | None] = mapped_column(sa.String(64))
    user_agent: Mapped[str | None] = mapped_column(sa.String(255))
    severidad: Mapped[str] = mapped_column(
        sa.String(16), nullable=False, server_default="error", default="error"
    )
    componente: Mapped[str | None] = mapped_column(sa.String(32))
    codigo_http: Mapped[int | None] = mapped_column(sa.Integer)
    codigo_error: Mapped[str | None] = mapped_column(sa.String(128))
    version_app: Mapped[str | None] = mapped_column(sa.String(64))
    contexto: Mapped[dict[str, object] | None] = mapped_column(JSONB)
    resuelto_en: Mapped[datetime | None] = mapped_column(sa.TIMESTAMP(timezone=True))
    resuelto_por: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("usuarios.id", ondelete="SET NULL"),
    )
