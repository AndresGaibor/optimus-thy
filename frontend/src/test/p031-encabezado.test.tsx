import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CasoDetalle } from '../api/casos';
import { CasoEncabezado } from '../pages/medico/CasoEncabezado';

const sesion = vi.hoisted(() => ({ permisos: ['paciente.leer'] as string[] }));

vi.mock('../session/SessionContext', () => ({
  useSesionOpcional: () => ({
    permisos: sesion.permisos,
    usuario: { id: 'u-test' },
    rolActivo: 'medico',
  }),
  usePermisosSesion: () => sesion.permisos,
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

afterEach(() => {
  sesion.permisos = ['paciente.leer'];
});

describe('encabezado P03.1', () => {
  it('muestra Ver identidad como acción visible y exportación en acciones secundarias', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Ver identidad' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    const exportar = await screen.findByRole('menuitem', {
      name: /Exportar datos del paciente/i,
    });
    expect(exportar).not.toHaveAttribute('aria-disabled');
  });

  it('oculta identidad y deshabilita exportación sin permiso de lectura', async () => {
    sesion.permisos = [];
    const user = (await import('@testing-library/user-event')).default.setup();
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Ver identidad' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    const exportar = await screen.findByRole('menuitem', {
      name: /Exportar datos del paciente/i,
    });
    expect(exportar).toHaveAttribute('aria-disabled', 'true');
  });
});
