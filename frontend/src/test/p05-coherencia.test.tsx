import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { evaluarCoherenciaInferencia } from '../pages/medico/resultados/coherenciaDatos';
import { ResultadoNodulo } from '../pages/medico/ResultadoNodulo';
import { inferenciaGeometriaDemo } from '../mocks/medicos-escenarios';
import { inferenciasDelCasoP022 } from '../mocks/medicos-p022';

function nodulo(cambios: Partial<NoduloInferencia> = {}): NoduloInferencia {
  return {
    indice: 1,
    clase: 'benigno',
    confianza: 0.8,
    probabilidad_benigno: 0.8,
    probabilidad_maligno: 0.2,
    caja: { x: 10, y: 10, w: 80, h: 80 },
    region_analizada: null,
    pixeles_mascara: 100,
    artefactos: { mascara_url: null, mgac_url: null, xml_url: null, superposicion_url: null },
    ...cambios,
  };
}

function inferencia(cambios: Partial<Inferencia> = {}): Inferencia {
  return {
    id: 'inf-coherencia',
    imagen_id: 'img-coherencia',
    modelo: { id: 'm1', nombre: 'Swin', version: '1.0' },
    resultado: 'benigno',
    confianza: 0.8,
    revisada: false,
    tiempo_ms: 100,
    ancho: 300,
    alto: 300,
    version_contrato: '1.1',
    huella_modelos: 'huella',
    umbrales: { max_nodulos: 3 },
    creado_en: '2026-06-10T10:00:00Z',
    nodulos: [nodulo()],
    ...cambios,
  };
}

function montar(inferenciaDatos: Inferencia) {
  render(
    <ResultadoNodulo
      inferencia={inferenciaDatos}
      nodulo={inferenciaDatos.nodulos[0] ?? null}
      indiceSeleccionado={inferenciaDatos.nodulos[0]?.indice ?? null}
      onSeleccionarIndice={vi.fn()}
    />,
  );
}

describe('coherencia clínica P05', () => {
  it('señala clase benigna con probabilidades 0/1 sin modificar los valores mostrados', () => {
    const n = nodulo({ probabilidad_benigno: 0, probabilidad_maligno: 1 });
    const datos = inferencia({ confianza: 0, nodulos: [n] });
    expect(evaluarCoherenciaInferencia(datos).issues.map((issue) => issue.codigo)).toContain(
      'clase_probabilidad_contradictoria',
    );
    montar(datos);
    expect(
      screen.getByText('Datos de la inferencia inconsistentes o incompletos'),
    ).toBeInTheDocument();
    expect(screen.getByText(/clase benigna con probabilidad maligna mayor/)).toBeInTheDocument();
    expect(screen.getByText('0 %')).toBeInTheDocument();
    expect(screen.getByText('100 %')).toBeInTheDocument();
  });

  it('no marca contradicción cuando el resultado global maligno coexiste con un nódulo benigno coherente', () => {
    const maligno = nodulo({
      indice: 1,
      clase: 'maligno',
      probabilidad_benigno: 0.1,
      probabilidad_maligno: 0.9,
      confianza: 0.9,
    });
    const benigno = nodulo({
      indice: 2,
      clase: 'benigno',
      probabilidad_benigno: 0.8,
      probabilidad_maligno: 0.2,
    });
    const datos = inferencia({ resultado: 'maligno', confianza: 0.9, nodulos: [maligno, benigno] });
    expect(evaluarCoherenciaInferencia(datos).issues).toEqual([]);
    montar(datos);
    expect(
      screen.queryByText('Datos de la inferencia inconsistentes o incompletos'),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['caso-puntajes', /probabilidad maligna mayor/],
    ['caso-parcial', /fuera de rango|incompletos/],
    ['caso-fuera-marco', /fuera del marco/],
    ['caso-divergencia', /agregado|Puntuación global|Resultado global/],
  ])('muestra aviso explícito en el escenario %s sin ocultar el resultado', (caso, patron) => {
    const datos = inferenciasDelCasoP022(caso)?.[0];
    expect(datos).toBeDefined();
    montar(datos!);
    expect(
      screen.getByText('Datos de la inferencia inconsistentes o incompletos'),
    ).toBeInTheDocument();
    expect(screen.getAllByText(patron).length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'La clasificación de IA no constituye un diagnóstico ni estima el riesgo clínico.',
      ),
    ).toBeInTheDocument();
  });

  it('muestra aviso cuando faltan dimensiones válidas en el escenario de geometría', () => {
    expect(
      evaluarCoherenciaInferencia(inferenciaGeometriaDemo).issues.map((issue) => issue.codigo),
    ).toContain('dimensiones_invalidas');
    montar(inferenciaGeometriaDemo);
    expect(screen.getByText(/Dimensiones de imagen incompletas o inválidas/)).toBeInTheDocument();
  });
});
