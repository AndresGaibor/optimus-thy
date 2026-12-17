"""Detalle ampliado de errores operativos."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0038"
down_revision: str | None = "0037"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "errores_app",
        sa.Column("severidad", sa.String(length=16), server_default="error", nullable=False),
    )
    op.add_column("errores_app", sa.Column("componente", sa.String(length=32), nullable=True))
    op.add_column("errores_app", sa.Column("codigo_http", sa.Integer(), nullable=True))
    op.add_column("errores_app", sa.Column("codigo_error", sa.String(length=128), nullable=True))
    op.add_column("errores_app", sa.Column("version_app", sa.String(length=64), nullable=True))
    op.add_column(
        "errores_app",
        sa.Column("contexto", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )
    op.create_index(
        "ix_errores_app_severidad_ocurrido", "errores_app", ["severidad", "ocurrido_en"]
    )


def downgrade() -> None:
    op.drop_index("ix_errores_app_severidad_ocurrido", table_name="errores_app")
    op.drop_column("errores_app", "contexto")
    op.drop_column("errores_app", "version_app")
    op.drop_column("errores_app", "codigo_error")
    op.drop_column("errores_app", "codigo_http")
    op.drop_column("errores_app", "componente")
    op.drop_column("errores_app", "severidad")
