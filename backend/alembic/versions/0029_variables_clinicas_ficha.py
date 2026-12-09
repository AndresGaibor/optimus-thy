"""Variables clínicas y demográficas de la ficha (RF-CLI-01, RF-CLI-11).

Revision ID: 0029
Revises: 0028
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision: str = "0029"
down_revision: str | None = "0028"
branch_labels = None
depends_on = None

COLUMNAS = (
    ("edad_anios", sa.SmallInteger()),
    ("sexo", sa.String(32)),
    ("antecedente_familiar_cancer_tiroideo", sa.Boolean()),
    ("composicion_nodulo", sa.String(32)),
    ("ecogenicidad", sa.String(32)),
    ("forma_nodulo", sa.String(32)),
    ("margenes_nodulo", sa.String(32)),
    ("focos_ecogenicos", JSONB()),
    ("tirads_puntaje", sa.SmallInteger()),
    ("resultado_histopatologico", sa.String(32)),
    ("estado_malignidad", sa.String(16)),
)


def upgrade() -> None:
    for nombre, tipo in COLUMNAS:
        op.add_column("fichas_clinicas", sa.Column(nombre, tipo, nullable=True))
    op.create_check_constraint(
        "ck_fichas_clinicas_edad_anios",
        "fichas_clinicas",
        "edad_anios IS NULL OR (edad_anios >= 0 AND edad_anios <= 120)",
    )
    op.create_check_constraint(
        "ck_fichas_clinicas_tirads_puntaje",
        "fichas_clinicas",
        "tirads_puntaje IS NULL OR (tirads_puntaje >= 0 AND tirads_puntaje <= 14)",
    )


def downgrade() -> None:
    op.drop_constraint("ck_fichas_clinicas_tirads_puntaje", "fichas_clinicas", type_="check")
    op.drop_constraint("ck_fichas_clinicas_edad_anios", "fichas_clinicas", type_="check")
    for nombre, _ in reversed(COLUMNAS):
        op.drop_column("fichas_clinicas", nombre)
