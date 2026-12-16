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
  'inf-desc': 'Caso desconocido: resultado indeterminado y sin nodulos; prueba «Sin clasificar».',
  'inf-punt': 'Caso puntajes: probabilidades y confianza inconsistentes para datos inválidos.',
  'inf-parcial': 'Caso parcial: campos y probabilidades ausentes o fuera de rango.',
  'inf-div': 'Caso divergencia: resultado global maligno frente a nodulo benigno.',
} as const;

/** Escenarios de estrés o históricos explícitamente fuera de una invariante geométrica. */
const ESCENARIOS_FUERA_CONTRATO = {
  'inf-1': 'Demo histórica sin geometría de caja (null) para el visor original.',
  'inf-geometria': 'Escenario explícito de geometría ausente para probar el visor.',
  'inf-fuera': 'Escenario de estrés con caja fuera del marco de la imagen.',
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

  it('los fixtures válidos respetan límites, índices, clases y probabilidades del contrato', () => {
    const validos = [...fixturesPorId.values()].filter(
      (inferencia) => !(inferencia.id in ESCENARIOS_INCONSISTENTES),
    );

    for (const inferencia of validos) {
      expect(inferencia.nodulos.length, `${inferencia.id}: máximo de nódulos`).toBeLessThanOrEqual(
        3,
      );
      const indices = inferencia.nodulos.map((nodulo) => nodulo.indice);
      expect(new Set(indices).size, `${inferencia.id}: índices únicos`).toBe(indices.length);
      for (const indice of indices) {
        expect(Number.isInteger(indice), `${inferencia.id}: índice entero`).toBe(true);
        expect(indice, `${inferencia.id}: índice en rango`).toBeGreaterThanOrEqual(1);
        expect(indice, `${inferencia.id}: índice en rango`).toBeLessThanOrEqual(3);
      }

      if (inferencia.resultado === 'sin_nodulo') {
        expect(inferencia.nodulos, `${inferencia.id}: sin_nodulo sin nódulos`).toHaveLength(0);
        expect(inferencia.confianza, `${inferencia.id}: sin_nodulo sin confianza`).toBeNull();
        continue;
      }

      expect(['benigno', 'maligno'], `${inferencia.id}: resultado global`).toContain(
        inferencia.resultado,
      );
      if (typeof inferencia.confianza !== 'number' || !Number.isFinite(inferencia.confianza)) {
        throw new Error(`${inferencia.id}: confianza inválida`);
      }
      expect(inferencia.confianza, `${inferencia.id}: confianza en rango`).toBeGreaterThanOrEqual(
        0,
      );
      expect(inferencia.confianza, `${inferencia.id}: confianza en rango`).toBeLessThanOrEqual(1);
      expect(inferencia.nodulos.length, `${inferencia.id}: resultado con nódulos`).toBeGreaterThan(
        0,
      );

      for (const nodulo of inferencia.nodulos) {
        expect(['benigno', 'maligno'], `${inferencia.id}: clase de nódulo`).toContain(nodulo.clase);
        for (const campo of [
          nodulo.confianza,
          nodulo.probabilidad_benigno,
          nodulo.probabilidad_maligno,
        ]) {
          expect(typeof campo, `${inferencia.id}: probabilidad numérica`).toBe('number');
          expect(Number.isFinite(campo), `${inferencia.id}: probabilidad finita`).toBe(true);
          expect(campo, `${inferencia.id}: probabilidad en rango`).toBeGreaterThanOrEqual(0);
          expect(campo, `${inferencia.id}: probabilidad en rango`).toBeLessThanOrEqual(1);
        }
      }

      if (inferencia.id in ESCENARIOS_FUERA_CONTRATO) continue;
      const ancho = inferencia.ancho;
      const alto = inferencia.alto;
      if (typeof ancho !== 'number' || !Number.isFinite(ancho) || ancho <= 0) {
        throw new Error(`${inferencia.id}: ancho inválido`);
      }
      if (typeof alto !== 'number' || !Number.isFinite(alto) || alto <= 0) {
        throw new Error(`${inferencia.id}: alto inválido`);
      }
      for (const nodulo of inferencia.nodulos) {
        const { x, y, w, h } = nodulo.caja;
        if (
          typeof x !== 'number' ||
          typeof y !== 'number' ||
          typeof w !== 'number' ||
          typeof h !== 'number' ||
          ![x, y, w, h].every((valor) => Number.isFinite(valor))
        ) {
          throw new Error(`${inferencia.id}: caja no numérica`);
        }
        expect(w, `${inferencia.id}: ancho de caja positivo`).toBeGreaterThan(0);
        expect(h, `${inferencia.id}: alto de caja positivo`).toBeGreaterThan(0);
        expect(x, `${inferencia.id}: caja dentro del ancho`).toBeGreaterThanOrEqual(0);
        expect(y, `${inferencia.id}: caja dentro del alto`).toBeGreaterThanOrEqual(0);
        expect(x + w, `${inferencia.id}: caja dentro del ancho`).toBeLessThanOrEqual(ancho);
        expect(y + h, `${inferencia.id}: caja dentro del alto`).toBeLessThanOrEqual(alto);
      }
    }
  });
});
