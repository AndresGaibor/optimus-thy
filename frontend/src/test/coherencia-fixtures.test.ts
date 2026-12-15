import { describe, expect, it } from 'vitest';
import type { Inferencia } from '../api/resultados';
import { inferenciasDemo, resultadosDemo } from '../mocks/medicos';
import {
  inferenciaGeometriaDemo,
  inferenciaSinNoduloDemo,
  inferenciaTresNodulosDemo,
  inferenciasMultiplesDemo,
} from '../mocks/medicos-escenarios';
import { casosP022, inferenciasDelCasoP022 } from '../mocks/medicos-p022';

/**
 * Escenarios construidos a propósito para probar datos inconsistentes.
 * No representan la salida válida de `_resultado` en
 * `backend/app/jobs/manejadores.py` y quedan fuera de la coherencia global.
 */
const ESCENARIOS_INCONSISTENTES = {
  'inf-desc': 'Caso desconocido: resultado indeterminado y sin nódulos; prueba «Sin clasificar».',
  'inf-punt': 'Caso puntajes: probabilidades y confianza inconsistentes para datos inválidos.',
  'inf-parcial': 'Caso parcial: campos y probabilidades ausentes o fuera de rango.',
  'inf-div': 'Caso divergencia: resultado global maligno frente a nódulo benigno.',
} as const;

function resultadoGlobal(inferencia: Inferencia): { resultado: string; confianza: number | null } {
  const nodulos = inferencia.nodulos;
  if (nodulos.length === 0) return { resultado: 'sin_nodulo', confianza: null };

  const malignos = nodulos.filter((nodulo) => nodulo.clase === 'maligno');
  if (malignos.length > 0) {
    const probabilidades = malignos.map((nodulo) => nodulo.probabilidad_maligno);
    if (probabilidades.some((valor) => typeof valor !== 'number' || !Number.isFinite(valor))) {
      throw new Error(`Fixture válido ${inferencia.id}: nódulo maligno sin probabilidad válida`);
    }
    return {
      resultado: 'maligno',
      confianza: Number(Math.max(...(probabilidades as number[])).toFixed(6)),
    };
  }

  const probabilidades = nodulos.map((nodulo) => nodulo.probabilidad_benigno);
  if (probabilidades.some((valor) => typeof valor !== 'number' || !Number.isFinite(valor))) {
    throw new Error(`Fixture válido ${inferencia.id}: nódulo benigno sin probabilidad válida`);
  }
  return {
    resultado: 'benigno',
    confianza: Number(Math.max(...(probabilidades as number[])).toFixed(6)),
  };
}

const fixturesPorId = new Map<string, Inferencia>();
for (const inferencia of [
  ...inferenciasDemo,
  ...resultadosDemo,
  ...inferenciasMultiplesDemo,
  inferenciaSinNoduloDemo,
  inferenciaTresNodulosDemo,
  inferenciaGeometriaDemo,
  ...casosP022.flatMap((caso) => inferenciasDelCasoP022(caso.id) ?? []),
]) {
  fixturesPorId.set(inferencia.id, inferencia);
}

describe('coherencia de fixtures clínicos con el contrato de resultados', () => {
  it('los casos diseñados para datos inconsistentes están identificados y existen', () => {
    for (const id of Object.keys(ESCENARIOS_INCONSISTENTES)) {
      expect(fixturesPorId.has(id), `falta el escenario inconsistente ${id}`).toBe(true);
    }
  });

  it('todos los resultados válidos siguen la clasificación global y puntuación del backend', () => {
    const validos = [...fixturesPorId.values()].filter(
      (inferencia) => !(inferencia.id in ESCENARIOS_INCONSISTENTES),
    );
    expect(validos.length).toBeGreaterThan(0);

    for (const inferencia of validos) {
      const esperado = resultadoGlobal(inferencia);
      expect(
        {
          id: inferencia.id,
          resultado: inferencia.resultado,
          confianza: inferencia.confianza,
        },
        `${inferencia.id} no cumple el contrato global`,
      ).toEqual({
        id: inferencia.id,
        ...esperado,
      });
    }
  });
});
