"""Una sola versión activa de modelo de IA, garantizada por la base de datos.

Revision ID: 0028
Revises: 0027
"""

from __future__ import annotations

from alembic import op

revision: str = "0028"
down_revision: str | None = "0027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Estado heredado: conserva activa solo la versión más reciente.
    op.execute(
        "UPDATE modelos_ia SET activo = false WHERE activo AND id <> "
        "(SELECT id FROM modelos_ia WHERE activo ORDER BY creado_en DESC, id DESC LIMIT 1)"
    )
    op.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_modelos_ia_activo ON modelos_ia (activo) WHERE activo"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_modelos_ia_activo")
