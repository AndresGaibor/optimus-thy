"""Interruptor CONSENTIMIENTO_REQUERIDO."""

from __future__ import annotations

import uuid
from typing import Any

import pytest

from app.api import consentimientos
from app.config import Settings


def test_sin_requisito_no_se_consulta_la_base(monkeypatch: pytest.MonkeyPatch) -> None:
    """Con el requisito desactivado el caso siempre cuenta como consentido."""
    monkeypatch.setattr(
        consentimientos, "get_settings", lambda: Settings(consentimiento_requerido=False)
    )
    base: Any = None  # una consulta real fallaría: no debe llegar a hacerla

    assert consentimientos.hay_consentimiento_vigente(base, uuid.uuid4()) is True


def test_por_defecto_el_consentimiento_es_obligatorio() -> None:
    assert Settings().consentimiento_requerido is True
