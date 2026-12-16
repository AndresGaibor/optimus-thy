"""Errores operativos de la aplicación y su resolución."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0035"
down_revision: str | None = "0034"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "errores_app",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column(
            "ocurrido_en",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("origen", sa.String(length=16), nullable=False),
        sa.Column("huella", sa.String(length=64), nullable=False),
        sa.Column("tipo", sa.String(length=128), nullable=True),
        sa.Column("mensaje", sa.String(length=500), nullable=False),
        sa.Column("traza", sa.Text(), nullable=True),
        sa.Column("ruta", sa.String(length=255), nullable=True),
        sa.Column("metodo", sa.String(length=8), nullable=True),
        sa.Column("request_id", sa.String(length=64), nullable=True),
        sa.Column("usuario_id", sa.UUID(as_uuid=True), nullable=True),
        sa.Column("institucion_id", sa.UUID(as_uuid=True), nullable=True),
        sa.Column("rol", sa.String(length=64), nullable=True),
        sa.Column("user_agent", sa.String(length=255), nullable=True),
        sa.Column("resuelto_en", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.Column("resuelto_por", sa.UUID(as_uuid=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["usuario_id"],
            ["usuarios.id"],
            name=op.f("fk_errores_app_usuario_id_usuarios"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["institucion_id"],
            ["instituciones.id"],
            name=op.f("fk_errores_app_institucion_id_instituciones"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["resuelto_por"],
            ["usuarios.id"],
            name=op.f("fk_errores_app_resuelto_por_usuarios"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_errores_app")),
    )
    op.create_index(op.f("ix_errores_app_usuario_id"), "errores_app", ["usuario_id"], unique=False)
    op.create_index(
        "ix_errores_app_huella_ocurrido", "errores_app", ["huella", "ocurrido_en"], unique=False
    )
    op.create_index("ix_errores_app_ocurrido_en", "errores_app", ["ocurrido_en"], unique=False)
    op.create_index(
        "ix_errores_app_institucion_id", "errores_app", ["institucion_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_errores_app_institucion_id", table_name="errores_app")
    op.drop_index("ix_errores_app_ocurrido_en", table_name="errores_app")
    op.drop_index("ix_errores_app_huella_ocurrido", table_name="errores_app")
    op.drop_index(op.f("ix_errores_app_usuario_id"), table_name="errores_app")
    op.drop_table("errores_app")
