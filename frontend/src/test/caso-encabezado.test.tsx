import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CasoDetalle } from '../api/casos';
import { CasoEncabezado } from '../pages/medico/CasoEncabezado';

vi.mock('../pages/medico/ExportarPaciente', () => ({
  ExportarPaciente: () => null,
}));

const CASO: CasoDetalle = {
  id: 'caso-demo',
  codigo: 'CASO-0001',
  paciente_id: 'paciente-demo',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-05-01T09:00:00Z',
  tiene_ficha: false,
  documentos: 0,
  imagenes: 0,
  consentimientos: 0,
};

describe('encabezado del caso', () => {
  it('conserva el enlace de análisis, evita repetir título y fecha', () => {
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Analizar ecografías' })).toHaveAttribute(
      'href',
      '/medico/pacientes/paciente-demo/inferencia?caso=caso-demo',
    );
    expect(screen.getByRole('heading', { name: 'Caso clínico' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Caso CASO-0001' })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Creado el/)).toHaveLength(1);
  });

  it('presenta Caso creado y una acción para continuar a la ficha clínica', () => {
    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/medico/casos/caso-demo', state: { casoCreado: true } }]}
      >
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Caso creado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continuar a ficha clínica' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=ficha',
    );
  });
});
