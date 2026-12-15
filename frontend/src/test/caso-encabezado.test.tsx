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
  it('enlaza al análisis con el paciente y caso actuales', () => {
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Analizar ecografías' })).toHaveAttribute(
      'href',
      '/medico/pacientes/paciente-demo/inferencia?caso=caso-demo',
    );
  });
});
