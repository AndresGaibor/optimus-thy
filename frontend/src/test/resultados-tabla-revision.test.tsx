import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ResultadoGuardado } from '../api/resultados';
import { ResultadosTabla } from '../pages/medico/resultados/ResultadosTabla';

const base: ResultadoGuardado = {
  id: 'inf-1',
  imagen_id: 'img-1',
  caso_id: 'caso-1',
  caso_codigo: 'CASO-001',
  paciente_codigo: 'PAC-001',
  modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
  resultado: 'benigno',
  confianza: 0.9,
  revisada: true,
  tiempo_ms: null,
  ancho: null,
  alto: null,
  version_contrato: null,
  huella_modelos: null,
  umbrales: null,
  creado_en: '2026-06-10T10:00:00Z',
  nodulos: [],
};

describe('estado de revisión en resultados médicos', () => {
  it('distingue revisada, pendiente y estado ausente sin consultas adicionales', () => {
    const onOrden = vi.fn();
    const resultados = [
      base,
      { ...base, id: 'inf-2', revisada: false },
      { ...base, id: 'inf-3', revisada: undefined } as unknown as ResultadoGuardado,
    ];
    render(
      <MemoryRouter>
        <ResultadosTabla
          resultados={resultados}
          descargandoId={null}
          onDescargar={vi.fn()}
          onConclusion={vi.fn()}
          orden="creado_en"
          direccion="desc"
          onOrden={onOrden}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('columnheader', { name: 'Revisión médica' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Fecha' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(screen.getByText('Revisada')).toBeInTheDocument();
    expect(screen.getByText('Pendiente de revisión')).toBeInTheDocument();
    expect(screen.getByText('Sin verificar')).toBeInTheDocument();
    expect(screen.getAllByText('IA: benigno')).toHaveLength(3);
    expect(
      screen.queryByRole('columnheader', { name: 'Puntuación del modelo' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /resultado de PAC-001/i })[0]).toHaveAttribute(
      'href',
      '/medico/casos/caso-1?tab=resultados&inferencia=inf-1',
    );
    expect(screen.getAllByRole('link', { name: /abrir resultado/i })).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por Paciente / caso' }));
    expect(onOrden).toHaveBeenCalledWith('paciente');
  });
});
