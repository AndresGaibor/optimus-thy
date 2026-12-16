import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

beforeEach(() => {
  sesion.permisos = ['paciente.leer'];
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            nombres: 'Andrés',
            apellidos: 'Prueba',
            documento: 'AB-12345',
            fecha_nacimiento: '1979-11-02',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('encabezado P03.1', () => {
  it('agrupa identidad y exportación en acciones secundarias', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Ver identidad' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    expect(await screen.findByRole('menuitem', { name: /Mostrar identidad/i })).not.toHaveAttribute(
      'aria-disabled',
    );
    const exportar = await screen.findByRole('menuitem', {
      name: /Exportar datos del paciente/i,
    });
    expect(exportar).not.toHaveAttribute('aria-disabled');
  });

  it('muestra y oculta el nombre del paciente sin confirmación', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    await user.click(await screen.findByRole('menuitem', { name: /Mostrar identidad/i }));
    expect(await screen.findByText(/Andrés Prueba/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    await user.click(await screen.findByRole('menuitem', { name: /Ocultar identidad/i }));
    expect(screen.queryByText(/Andrés Prueba/)).not.toBeInTheDocument();
  });

  it('oculta identidad y deshabilita exportación sin permiso de lectura', async () => {
    sesion.permisos = [];
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CasoEncabezado caso={CASO} errorExportacion={null} onErrorExportacion={() => {}} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Ver identidad' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acciones del caso' }));
    expect(screen.queryByRole('menuitem', { name: /Mostrar identidad/i })).not.toBeInTheDocument();
    const exportar = await screen.findByRole('menuitem', {
      name: /Exportar datos del paciente/i,
    });
    expect(exportar).toHaveAttribute('aria-disabled', 'true');
  });
});
