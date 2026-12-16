import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import { ResultadoNodulo } from '../pages/medico/ResultadoNodulo';

function nodulo(cambios: Partial<NoduloInferencia> = {}): NoduloInferencia {
  return {
    indice: 1,
    clase: 'benigno',
    confianza: 0.9,
    probabilidad_benigno: 0.9,
    probabilidad_maligno: 0.1,
    caja: { x: 10, y: 10, w: 50, h: 50 },
    region_analizada: null,
    pixeles_mascara: 1234,
    artefactos: {
      mascara_url: null,
      mgac_url: null,
      xml_url: null,
      superposicion_url: null,
    },
    ...cambios,
  };
}

function inferencia(cambios: Partial<Inferencia> = {}): Inferencia {
  const n = nodulo();
  return {
    id: 'inferencia-tecnica',
    imagen_id: 'imagen-tecnica',
    modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
    resultado: 'benigno',
    confianza: 0.9,
    revisada: false,
    tiempo_ms: 11800,
    ancho: 300,
    alto: 300,
    version_contrato: '1.1',
    huella_modelos: 'a'.repeat(64),
    umbrales: { max_nodulos: 3 },
    creado_en: '2026-05-10T09:05:00Z',
    nodulos: [n],
    ...cambios,
  };
}

describe('inspector P02.2', () => {
  it('no repite clase ni puntuaciones cuando coinciden y conserva global exacta en detalle', async () => {
    const user = userEvent.setup();
    render(
      <ResultadoNodulo
        inferencia={inferencia()}
        nodulo={nodulo()}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
        casoId="caso-tecnico"
      />,
    );

    expect(screen.getByText('Benigno')).toBeInTheDocument();
    expect(screen.queryByText(/Resultado global/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nódulo 1 ·/)).not.toBeInTheDocument();
    expect(screen.getByText('Puntuaciones del nódulo 1')).toBeInTheDocument();
    expect(screen.getAllByText('90 %')).toHaveLength(1);
    expect(screen.queryByText(/Puntuación global/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Detalles técnicos' }));
    expect(screen.getByText('Puntuación de la clase global')).toBeInTheDocument();
  });

  it('distingue clasificación global y del nódulo cuando difieren', () => {
    const n = nodulo({ clase: 'benigno', probabilidad_benigno: 0.7, probabilidad_maligno: 0.3 });
    render(
      <ResultadoNodulo
        inferencia={inferencia({ resultado: 'maligno', confianza: 0.83, nodulos: [n] })}
        nodulo={n}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
      />,
    );

    expect(screen.getByText('Resultado global')).toBeInTheDocument();
    expect(screen.getByText('Maligno')).toBeInTheDocument();
    expect(screen.getByText(/Puntuación global: 83 %/)).toBeInTheDocument();
    expect(screen.getByText(/Nódulo 1 ·/)).toBeInTheDocument();
    expect(screen.getByText('Puntuaciones del nódulo 1')).toBeInTheDocument();
  });

  it('muestra Sin clasificar y No disponible sin convertir valores', () => {
    const n = nodulo({ clase: null, probabilidad_benigno: null, probabilidad_maligno: 1.2 });
    render(
      <ResultadoNodulo
        inferencia={inferencia({
          resultado: 'desconocido',
          confianza: null,
          nodulos: [n],
        })}
        nodulo={n}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
      />,
    );

    expect(screen.getAllByText(/Sin clasificar/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Clasificación.*benigno/i)).not.toBeInTheDocument();
    expect(screen.getByText('No disponible')).toBeInTheDocument();
    expect(screen.getByText('Fuera de rango (1.2)')).toBeInTheDocument();
    expect(screen.getByText(/Puntuación global: No disponible/)).toBeInTheDocument();
    expect(
      screen.getByText('Datos de la inferencia inconsistentes o incompletos'),
    ).toBeInTheDocument();
  });

  it('sin nódulos usa el texto obligatorio y no inventa 0 %', () => {
    render(
      <ResultadoNodulo
        inferencia={inferencia({ resultado: 'sin_nodulo', confianza: null, nodulos: [] })}
        nodulo={null}
        indiceSeleccionado={null}
        onSeleccionarIndice={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Sin nódulos detectados').length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/0 %/)).not.toBeInTheDocument();
  });

  it('expone IDs completos, parámetros y copia accesible en el detalle técnico', async () => {
    const user = userEvent.setup();
    const escribir = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: escribir },
    });
    render(
      <ResultadoNodulo
        inferencia={inferencia()}
        nodulo={nodulo()}
        indiceSeleccionado={1}
        onSeleccionarIndice={vi.fn()}
        casoId="caso-completo"
      />,
    );

    const boton = screen.getByRole('button', { name: 'Detalles técnicos' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    const controlId = boton.getAttribute('aria-controls');
    expect(controlId).toBeTruthy();
    expect(screen.queryByText('inferencia-tecnica')).not.toBeInTheDocument();
    await user.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(controlId ?? '');
    expect(panel).toBeTruthy();
    expect(within(panel as HTMLElement).getByText('caso-completo')).toBeInTheDocument();
    expect(within(panel as HTMLElement).getByText('inferencia-tecnica')).toBeInTheDocument();
    expect(within(panel as HTMLElement).getByText('imagen-tecnica')).toBeInTheDocument();
    expect(within(panel as HTMLElement).getByText(/Umbrales y parámetros/)).toBeInTheDocument();
    expect(
      within(panel as HTMLElement).getByText(/Disponibilidad de recursos/),
    ).toBeInTheDocument();
    expect(screen.queryByText('https://')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copiar ID de caso' }));
    expect(escribir).toHaveBeenCalledWith('caso-completo');
  });
});
