"""Idempotencia de creación de casos y soporte de versión de ficha."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0032"
down_revision: str | None = "0031"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "casos",
        sa.Column("clave_idempotencia", sa.String(length=64), nullable=True),
    )
    op.create_unique_constraint(
        "uq_casos_paciente_clave_idempotencia",
        "casos",
        ["paciente_id", "clave_idempotencia"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_casos_paciente_clave_idempotencia",
        "casos",
        type_="unique",
    )
    op.drop_column("casos", "clave_idempotencia")
