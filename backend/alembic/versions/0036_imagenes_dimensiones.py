"""Dimensiones de imágenes guardadas para validar geometría del visor."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0036"
down_revision: str | None = "0035"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("imagenes", sa.Column("ancho", sa.Integer(), nullable=True))
    op.add_column("imagenes", sa.Column("alto", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("imagenes", "alto")
    op.drop_column("imagenes", "ancho")
