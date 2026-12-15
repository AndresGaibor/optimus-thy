import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InferenciaContexto } from '../pages/medico/inferencia/InferenciaContexto';

const estado = vi.hoisted(() => ({
  sesion: null as null | {
    usuario: { id: string };
    roles: string[];
    rolActivo: string;
    permisos: string[];
    segundosParaExpirar: number | null;
  },
}));

vi.mock('../session/SessionContext', () => ({
  useSesionOpcional: () => estado.sesion,
}));

const CASO = {
  id: 'caso-1',
  codigo: 'CASO-0001',
  paciente_id: 'pac-1',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-05-10T09:00:00Z',
};

function json(cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('identidad autorizada en el contexto clínico P02.3', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    estado.sesion = {
      usuario: { id: 'u-medico' },
      roles: ['doctor'],
      rolActivo: 'doctor',
      permisos: ['paciente.leer'],
      segundosParaExpirar: 3600,
    };
    fetchMock = vi.fn(async () =>
      json({
        nombres: 'Andrés',
        apellidos: 'Prueba',
        documento: 'AB-12345',
        fecha_nacimiento: '1979-11-02',
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  function montar(cambios: Partial<Parameters<typeof InferenciaContexto>[0]> = {}) {
    const props = {
      pacienteId: 'pac-1',
      pacienteCodigo: 'PAC-0001',
      casos: [CASO],
      casoId: CASO.id,
      onCambiarCaso: vi.fn(),
      cambiarBloqueado: false,
      ...cambios,
    };
    const vista = render(
      <MemoryRouter>
        <InferenciaContexto {...props} />
      </MemoryRouter>,
    );
    return {
      ...vista,
      rerenderContexto: (siguientes: Partial<Parameters<typeof InferenciaContexto>[0]>) =>
        vista.rerender(
          <MemoryRouter>
            <InferenciaContexto {...props} {...siguientes} />
          </MemoryRouter>,
        ),
    };
  }

  it('ofrece «Ver identidad» solo al rol autorizado y la muestra tras verificar', async () => {
    const usuario = userEvent.setup();
    const { rerenderContexto } = montar();
    expect(screen.getByText('Paciente PAC-0001 · Caso CASO-0001')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Ver identidad' }));
    const dialogo = within(await screen.findByRole('dialog', { name: 'Identidad del paciente' }));
    expect(dialogo.getByText('PAC-0001')).toBeInTheDocument();
    expect(dialogo.queryByText('AB-12345')).not.toBeInTheDocument();
    await usuario.click(dialogo.getByRole('button', { name: 'Verificar identidad' }));
    expect(await dialogo.findByText('AB-12345')).toBeInTheDocument();
    expect(dialogo.getByText(/Andrés Prueba/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await usuario.click(dialogo.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/Andrés Prueba/)).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Ver identidad' }));
    await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Cancelar' });
    expect(screen.queryByText('AB-12345')).not.toBeInTheDocument();

    estado.sesion = null;
    rerenderContexto({});
    await waitFor(() => expect(screen.queryByText(/Andrés Prueba/)).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Ver identidad' })).not.toBeInTheDocument();
  });

  it('limpia la identidad al cambiar de paciente o de rol y no consulta si no hay permiso', async () => {
    const usuario = userEvent.setup();
    const { rerenderContexto } = montar();
    await usuario.click(screen.getByRole('button', { name: 'Ver identidad' }));
    const dialogo = within(await screen.findByRole('dialog', { name: 'Identidad del paciente' }));
    await usuario.click(dialogo.getByRole('button', { name: 'Verificar identidad' }));
    expect(await dialogo.findByText('AB-12345')).toBeInTheDocument();
    await usuario.click(dialogo.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    expect(screen.getByText(/Andrés Prueba/)).toBeInTheDocument();

    rerenderContexto({
      pacienteId: 'pac-2',
      pacienteCodigo: 'PAC-0002',
      casos: [{ ...CASO, id: 'caso-2', codigo: 'CASO-0002', paciente_id: 'pac-2' }],
      casoId: 'caso-2',
    });
    await waitFor(() => expect(screen.queryByText(/Andrés Prueba/)).not.toBeInTheDocument());
    expect(screen.getByText('Paciente PAC-0002 · Caso CASO-0002')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    estado.sesion = {
      usuario: { id: 'u-investigador' },
      roles: ['researcher'],
      rolActivo: 'researcher',
      permisos: ['investigacion.leer'],
      segundosParaExpirar: 3600,
    };
    rerenderContexto({});
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Ver identidad' })).not.toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
