"""Correlaciona los trabajos completados con su inferencia."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0030"
down_revision: str | None = "0029"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "trabajos",
        sa.Column(
            "inferencia_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("inferencias.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_trabajos_inferencia_id", "trabajos", ["inferencia_id"], unique=False)
    op.add_column("trabajos", sa.Column("clave_idempotencia", sa.String(length=64), nullable=True))
    op.create_unique_constraint(
        "uq_trabajos_dueno_clave", "trabajos", ["creado_por", "clave_idempotencia"]
    )


def downgrade() -> None:
    op.drop_constraint("uq_trabajos_dueno_clave", "trabajos", type_="unique")
    op.drop_column("trabajos", "clave_idempotencia")
    op.drop_index("ix_trabajos_inferencia_id", table_name="trabajos")
    op.drop_column("trabajos", "inferencia_id")
