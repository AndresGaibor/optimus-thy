"""Propuesta versionada de TI-RADS basada en el protocolo aprobado (P03-B19).

No está conectada a la API, al cálculo vigente ni a migraciones. Su activación
requiere validación y aprobación explícita del responsable clínico. El cálculo
vigente de `backend/app/api/fichas.py` permanece sin cambios y las fichas y
versiones históricas no se recalculan.

Diferencia propuesta frente a la regla vigente:
- `macrocalcificaciones` aporta 1 (vigente: 2).
- `calcificaciones_perifericas` aporta 2 (vigente: 2).
- `puntiformes` aporta 3 (vigente: 3).
- Los focos aplicables se suman (vigente: toma el máximo).
- `ninguno` sigue excluyendo otros focos; una lista vacía o nula deja puntaje nulo.
"""

from __future__ import annotations

from collections.abc import Iterable

VERSION_PROTOCOLO = "acr-2017-protocolo-v2"

PUNTOS_COMPOSICION_V2: dict[str, int] = {
    "quistico": 0,
    "esponjiforme": 0,
    "mixto": 1,
    "solido": 2,
}
PUNTOS_ECOGENICIDAD_V2: dict[str, int] = {
    "anecoico": 0,
    "hiperecoico": 1,
    "isoecoico": 1,
    "hipoecoico": 2,
    "muy_hipoecoico": 3,
}
PUNTOS_FORMA_V2: dict[str, int] = {"mas_ancha_que_alta": 0, "mas_alta_que_ancha": 3}
PUNTOS_MARGENES_V2: dict[str, int] = {
    "lisos": 0,
    "mal_definidos": 0,
    "lobulados": 2,
    "irregulares": 2,
    "extension_extratiroidea": 3,
}
PUNTOS_FOCOS_V2: dict[str, int] = {
    "ninguno": 0,
    "macrocalcificaciones": 1,
    "calcificaciones_perifericas": 2,
    "puntiformes": 3,
}

#: Puntaje máximo de la propuesta; requiere ampliar el CHECK futuro (hoy 0-14).
PUNTAJE_MAXIMO_V2 = 2 + 3 + 3 + 3 + (1 + 2 + 3)


def _focos_propuesta(focos: Iterable[str] | None) -> list[str] | None:
    if focos is None:
        return None
    unicos: list[str] = []
    for foco in focos:
        if foco not in PUNTOS_FOCOS_V2:
            raise ValueError(f"Foco ecogénico desconocido: {foco}")
        if foco not in unicos:
            unicos.append(foco)
    if not unicos:
        return None
    if "ninguno" in unicos and len(unicos) > 1:
        raise ValueError("«ninguno» no puede combinarse con otros focos ecogénicos.")
    return unicos


def puntaje_tirads_propuesta_v2(
    *,
    composicion: str | None,
    ecogenicidad: str | None,
    forma: str | None,
    margenes: str | None,
    focos: Iterable[str] | None,
) -> int | None:
    """Calcula el puntaje de la propuesta v2 sin modificar datos persistidos."""
    focos_validos = _focos_propuesta(focos)
    if not (
        composicion in PUNTOS_COMPOSICION_V2
        and ecogenicidad in PUNTOS_ECOGENICIDAD_V2
        and forma in PUNTOS_FORMA_V2
        and margenes in PUNTOS_MARGENES_V2
        and focos_validos
    ):
        return None
    return (
        PUNTOS_COMPOSICION_V2[composicion]
        + PUNTOS_ECOGENICIDAD_V2[ecogenicidad]
        + PUNTOS_FORMA_V2[forma]
        + PUNTOS_MARGENES_V2[margenes]
        + sum(PUNTOS_FOCOS_V2[foco] for foco in focos_validos)
    )


def categoria_tirads_propuesta_v2(puntaje: int) -> str:
    """Categoría de la propuesta v2; no se usa en producción mientras P03-B19 siga bloqueado."""
    if puntaje <= 1:
        return "TR1"
    if puntaje == 2:
        return "TR2"
    if puntaje == 3:
        return "TR3"
    if puntaje <= 6:
        return "TR4"
    return "TR5"
