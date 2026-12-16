"""Rol efectivo con el que se registró cada conclusión médica."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0034"
down_revision: str | None = "0033"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("decisiones_medicas", sa.Column("rol_efectivo", sa.String(length=64)))


def downgrade() -> None:
    op.drop_column("decisiones_medicas", "rol_efectivo")
