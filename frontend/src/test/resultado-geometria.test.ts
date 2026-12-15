// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { NoduloInferencia } from '../api/resultados';
import { cajaEnImagen } from '../pages/medico/resultados/resultadoArtefactosTipos';

const nodulo = (caja: NoduloInferencia['caja']): NoduloInferencia => ({
  indice: 1,
  clase: 'benigno',
  confianza: null,
  probabilidad_benigno: null,
  probabilidad_maligno: null,
  caja,
  region_analizada: null,
  pixeles_mascara: null,
  artefactos: { mascara_url: null, mgac_url: null, xml_url: null, superposicion_url: null },
});

describe('Geometría de anotaciones clínicas', () => {
  it('acepta cajas reales dentro de la imagen', () => {
    expect(cajaEnImagen(nodulo({ x: 10, y: 20, w: 30, h: 40 }), 100, 100)).toBe(true);
  });
  it('rechaza coordenadas negativas, infinitas, fuera de imagen y dimensiones desconocidas', () => {
    expect(cajaEnImagen(nodulo({ x: -1, y: 0, w: 10, h: 10 }), 100, 100)).toBe(false);
    expect(cajaEnImagen(nodulo({ x: 0, y: 0, w: Infinity, h: 10 }), 100, 100)).toBe(false);
    expect(cajaEnImagen(nodulo({ x: 95, y: 0, w: 10, h: 10 }), 100, 100)).toBe(false);
    expect(cajaEnImagen(nodulo({ x: 0, y: 0, w: 10, h: 10 }), 0, 0)).toBe(false);
  });
});
