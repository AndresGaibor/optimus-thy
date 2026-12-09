import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModeloIA } from '../api/modelos';
import { ModelosPage } from '../pages/admin/ModelosPage';

const ACTIVO: ModeloIA = {
  id: 'modelo-activo',
  nombre: 'idi-086',
  version: 'v1.0',
  hash_pesos: 'a'.repeat(64),
  ruta_pesos: null,
  activo: true,
  creado_en: '2026-05-10T09:00:00Z',
};

const INACTIVO: ModeloIA = {
  id: 'modelo-inactivo',
  nombre: 'idi-086',
  version: 'v0.9',
  hash_pesos: 'b'.repeat(64),
  ruta_pesos: null,
  activo: false,
  creado_en: '2026-04-10T09:00:00Z',
};

const NUEVO: ModeloIA = {
  id: 'modelo-nuevo',
  nombre: 'idi-087',
  version: 'v1.1',
  hash_pesos: 'c'.repeat(64),
  ruta_pesos: null,
  activo: false,
  creado_en: '2026-12-01T10:00:00Z',
};

const CAPTION = 'Versiones registradas de modelos de IA';

interface Peticion {
  url: string;
  metodo: string;
}

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function diferir(): { promesa: Promise<void>; liberar: () => void } {
  let liberar: () => void = () => undefined;
  const promesa = new Promise<void>((resolver) => {
    liberar = resolver;
  });
  return { promesa, liberar };
}

function rutaDe(url: string): string {
  return new URL(url, 'http://localhost').pathname;
}

let modelosEstado: ModeloIA[];
let peticiones: Peticion[];
let fallosLista: number;
let fallarListaSiguiente: boolean;
let fallarCierre: boolean;
let registrarSinRespuesta: boolean;
let fallarActivacion: boolean;
let fallarPut: boolean;
let retenerCierre: Promise<void> | null;
let liberarCierre: (() => void) | null;
let retenerActivacion: Promise<void> | null;
let liberarActivacion: (() => void) | null;
let retenerPut: Promise<void> | null;
let liberarPut: (() => void) | null;
let indiceRetenido: number;

beforeEach(() => {
  vi.restoreAllMocks();
  peticiones = [];
  modelosEstado = [{ ...ACTIVO }, { ...INACTIVO }];
  fallosLista = 0;
  fallarListaSiguiente = false;
  fallarCierre = false;
  registrarSinRespuesta = false;
  fallarActivacion = false;
  fallarPut = false;
  retenerCierre = null;
  liberarCierre = null;
  retenerActivacion = null;
  liberarActivacion = null;
  retenerPut = null;
  liberarPut = null;
  indiceRetenido = 1;

  const mock = vi.fn(async (entrada: Request | string, init?: RequestInit) => {
    const esRequest = typeof entrada !== 'string';
    const url = esRequest ? entrada.url : entrada;
    const metodo = (esRequest ? entrada.method : (init?.method ?? 'GET')).toUpperCase();
    peticiones.push({ url, metodo });
    const ruta = rutaDe(url);

    if (metodo === 'GET' && ruta.endsWith('/modelos-ia')) {
      if (fallosLista > 0) {
        fallosLista -= 1;
        return responder({ error: { code: 'interno', message: 'Sin conexión.' } }, 500);
      }
      if (fallarListaSiguiente) {
        fallarListaSiguiente = false;
        return responder({ error: { code: 'interno', message: 'Sin conexión.' } }, 500);
      }
      return responder(modelosEstado);
    }

    if (metodo === 'POST' && ruta.endsWith('/modelos-ia/paquetes')) {
      return responder({ id: 'paquete-prueba' }, 202);
    }

    if (metodo === 'PUT' && /\/trozos\/\d+$/.test(ruta)) {
      if (fallarPut) throw new TypeError('Failed to fetch');
      const indice = Number(ruta.split('/').pop());
      if (retenerPut && indice === indiceRetenido) await retenerPut;
      return new Response(null, { status: 204 });
    }

    if (metodo === 'POST' && ruta.endsWith('/cerrar')) {
      if (retenerCierre) await retenerCierre;
      if (registrarSinRespuesta) {
        modelosEstado = [NUEVO, ...modelosEstado];
        throw new TypeError('Failed to fetch');
      }
      if (fallarCierre) {
        return responder(
          { error: { code: 'paquete_invalido', message: 'No se pudo procesar el paquete.' } },
          422,
        );
      }
      modelosEstado = [NUEVO, ...modelosEstado];
      return responder(NUEVO, 201);
    }

    if (metodo === 'DELETE' && ruta.includes('/modelos-ia/paquetes/')) {
      return new Response(null, { status: 204 });
    }

    if (metodo === 'POST' && ruta.endsWith('/activar')) {
      if (retenerActivacion) await retenerActivacion;
      if (fallarActivacion) {
        fallarListaSiguiente = true;
        return responder(
          {
            error: {
              code: 'modelo_no_encontrado',
              message: 'No se encontró el modelo solicitado.',
            },
          },
          422,
        );
      }
      const id = ruta.split('/').slice(-2)[0];
      modelosEstado = modelosEstado.map((modelo) => ({ ...modelo, activo: modelo.id === id }));
      return responder(modelosEstado.find((modelo) => modelo.id === id));
    }

    return responder({ error: { code: 'no_encontrado', message: 'Ruta desconocida.' } }, 404);
  });
  (globalThis as unknown as { fetch: typeof fetch }).fetch = mock as unknown as typeof fetch;
});

function montar() {
  return render(
    <MemoryRouter initialEntries={['/administrador/modelos']}>
      <ModelosPage />
    </MemoryRouter>,
  );
}

async function montarLista() {
  const utilidades = render(
    <MemoryRouter initialEntries={['/administrador/modelos']}>
      <ModelosPage />
    </MemoryRouter>,
  );
  await screen.findByRole('table', { name: CAPTION });
  return utilidades;
}

async function abrirSubida(usuario: UserEvent) {
  await usuario.click(screen.getByRole('button', { name: 'Subir modelo' }));
  return screen.findByRole('dialog', { name: 'Subir modelo' });
}

function archivoFalso(nombre: string, bytes: number): File {
  const base = new File(['x'], nombre, { type: 'application/zip' });
  Object.defineProperty(base, 'size', { value: bytes });
  const slice = base.slice.bind(base);
  Object.defineProperty(base, 'slice', {
    value: (inicio: number, fin: number) => {
      const trozo = slice(0, 0);
      Object.defineProperty(trozo, 'size', { value: Math.max(0, fin - inicio) });
      return trozo;
    },
  });
  return base;
}

async function elegir(_usuario: UserEvent, dialogo: HTMLElement, archivo: File) {
  const entrada = within(dialogo).getByLabelText(/arrastra el paquete zip/i);
  fireEvent.change(entrada, { target: { files: [archivo] } });
}

async function prepararSubida(usuario: UserEvent, archivo: File) {
  const dialogo = await abrirSubida(usuario);
  await elegir(usuario, dialogo, archivo);
  await usuario.type(within(dialogo).getByLabelText(/nombre del modelo/i), 'idi-087');
  await usuario.type(within(dialogo).getByLabelText(/^versión/i), 'v1.1');
  return dialogo;
}

describe('registro de versiones', () => {
  it('muestra versión, fecha y estado real en la tabla y el hash en el detalle', async () => {
    await montarLista();
    const fila = screen.getByRole('row', { name: /v1\.0/ });
    expect(within(fila).getByText('Activo')).toBeInTheDocument();
    expect(within(fila).getByText('10 de mayo de 2026')).toBeInTheDocument();
    expect(screen.queryByText(`${'a'.repeat(12)}…`)).not.toBeInTheDocument();

    await userEvent.click(
      within(fila).getByRole('button', { name: /ver detalle de idi-086 v1\.0/i }),
    );
    const panel = await screen.findByRole('dialog', { name: /detalle de la versión/i });
    expect(within(panel).getByText('a'.repeat(64))).toBeInTheDocument();
    expect(within(panel).getByText('10 de mayo de 2026')).toBeInTheDocument();
    expect(within(panel).getAllByText('Activo').length).toBeGreaterThan(0);
  });

  it('copia el SHA-256 completo solo cuando la operación termina', async () => {
    const escribir = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: escribir },
    });
    await montarLista();

    const fila = screen.getByRole('row', { name: /v0\.9/ });
    await userEvent.click(
      within(fila).getByRole('button', { name: /ver detalle de idi-086 v0\.9/i }),
    );
    const panel = await screen.findByRole('dialog', { name: /detalle de la versión/i });
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Copiar SHA-256 completo de idi-086 v0.9' }),
    );

    expect(escribir).toHaveBeenCalledWith('b'.repeat(64));
    expect(await screen.findByText('SHA-256 de idi-086 v0.9 copiado.')).toBeInTheDocument();
  });

  it('no anuncia éxito si el portapapeles falla', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(async () => Promise.reject(new Error('denegado'))) },
    });
    await montarLista();

    const fila = screen.getByRole('row', { name: /v0\.9/ });
    await userEvent.click(
      within(fila).getByRole('button', { name: /ver detalle de idi-086 v0\.9/i }),
    );
    const panel = await screen.findByRole('dialog', { name: /detalle de la versión/i });
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Copiar SHA-256 completo de idi-086 v0.9' }),
    );

    expect(await screen.findByText('No se pudo copiar')).toBeInTheDocument();
    expect(screen.queryByText('SHA-256 de idi-086 v0.9 copiado.')).not.toBeInTheDocument();
  });

  it('explica cómo activar cuando no hay modelo activo', async () => {
    modelosEstado = [{ ...INACTIVO }];
    montar();
    expect(await screen.findByText('No hay ningún modelo activo')).toBeInTheDocument();
    expect(
      screen.getByText('Activa una de las versiones registradas para sustituir la versión actual.'),
    ).toBeInTheDocument();
  });

  it('informa la inconsistencia de varios modelos activos sin elegir uno', async () => {
    modelosEstado = [{ ...ACTIVO }, { ...INACTIVO, activo: true }];
    montar();

    expect(await screen.findByText('Inconsistencia de modelos activos')).toBeInTheDocument();
    expect(screen.getByText(/devolvió 2 modelos activos a la vez/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Versión v1.0' }),
    ).not.toBeInTheDocument();
  });
});

describe('listado', () => {
  it('distingue el error del listado y reintenta sin mostrar el vacío', async () => {
    fallosLista = 1;
    montar();

    expect(await screen.findByText('No se pudieron cargar los modelos')).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay versiones registradas')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('table', { name: CAPTION })).toBeInTheDocument();
  });

  it('muestra el estado vacío con la acción de subir', async () => {
    modelosEstado = [];
    montar();

    expect(await screen.findByText('Aún no hay versiones registradas')).toBeInTheDocument();
    expect(screen.getByText('0 versiones registradas')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Subir modelo' }).length).toBeGreaterThan(0);
  });
});

describe('subida de paquetes', () => {
  it('rechaza extensión incorrecta, archivo vacío y paquete demasiado grande', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await abrirSubida(usuario);
    const entrada = within(dialogo).getByLabelText(/arrastra el paquete zip/i);

    fireEvent.change(entrada, {
      target: { files: [new File(['x'], 'modelo.tar', { type: 'application/x-tar' })] },
    });
    expect(
      await within(dialogo).findByText('El archivo debe ser un paquete ZIP.'),
    ).toBeInTheDocument();

    await elegir(usuario, dialogo, new File([], 'vacio.zip', { type: 'application/zip' }));
    expect(await within(dialogo).findByText('El archivo está vacío.')).toBeInTheDocument();

    fireEvent.change(entrada, {
      target: { files: [archivoFalso('grande.zip', 601 * 1024 * 1024)] },
    });
    expect(
      await within(dialogo).findByText('El paquete supera el límite de 600 MiB.'),
    ).toBeInTheDocument();
    expect(within(dialogo).queryByText('grande.zip')).not.toBeInTheDocument();
  });

  it('informa el progreso real por fragmentos y el procesamiento posterior', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const cierre = diferir();
    retenerCierre = cierre.promesa;
    liberarCierre = cierre.liberar;
    const segundo = diferir();
    retenerPut = segundo.promesa;
    liberarPut = segundo.liberar;
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 48 * 1024 * 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    await waitFor(() =>
      expect(
        within(dialogo).getByRole('progressbar', { name: 'Transferencia del paquete' }),
      ).toHaveAttribute('aria-valuenow', '52'),
    );
    expect(within(dialogo).getByText(/25,0 MiB de 48,0 MiB/)).toBeInTheDocument();
    liberarPut?.();
    expect(
      await within(dialogo).findByText('Procesando y validando el paquete…'),
    ).toBeInTheDocument();
    expect(peticiones.filter((peticion) => peticion.metodo === 'PUT')).toHaveLength(2);

    liberarCierre?.();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Subir modelo' })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(/Se registró idi-087 v1\.1\./)).toBeInTheDocument();
  });

  it('registra sin activar y conserva el modelo anterior como activo', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    expect(
      await screen.findByText('Se registró idi-087 v1.1. La nueva versión está inactiva.'),
    ).toBeInTheDocument();
    expect(peticiones.some((peticion) => peticion.url.endsWith('/activar'))).toBe(false);
    const activa = screen.getByRole('row', { name: /v1\.0/ });
    expect(within(activa).getByText('Activo')).toBeInTheDocument();
    const nueva = screen.getByRole('row', { name: /v1\.1/ });
    expect(within(nueva).getByText('Inactivo')).toBeInTheDocument();
  });

  it('conserva archivo, nombre y versión cuando el servidor rechaza el paquete', async () => {
    fallarCierre = true;
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    expect(await within(dialogo).findByText('No se pudo procesar el paquete.')).toBeInTheDocument();
    expect(within(dialogo).getByText('paquete.zip')).toBeInTheDocument();
    expect(within(dialogo).getByLabelText(/nombre del modelo/i)).toHaveValue('idi-087');
    expect(within(dialogo).getByLabelText(/^versión/i)).toHaveValue('v1.1');
  });

  it('reconcilia con la API cuando el cierre se pierde pero el paquete quedó registrado', async () => {
    registrarSinRespuesta = true;
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    expect(
      await screen.findByText('Se registró idi-087 v1.1. La nueva versión está inactiva.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /v1\.1/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Subir modelo' })).not.toBeInTheDocument(),
    );
  });

  it('no anuncia éxito si la versión ya existía antes de la subida', async () => {
    modelosEstado = [{ ...NUEVO }, ...modelosEstado];
    registrarSinRespuesta = true;
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    expect(
      await within(dialogo).findByText(/no se pudo confirmar si el modelo quedó registrado/i),
    ).toBeInTheDocument();
    expect(within(dialogo).getByLabelText(/nombre del modelo/i)).toHaveValue('idi-087');
    expect(within(dialogo).getByLabelText(/^versión/i)).toHaveValue('v1.1');
    expect(screen.queryByText(/Se registró idi-087 v1\.1/i)).not.toBeInTheDocument();
  });

  it('limpia el paquete cuando la transferencia falla en red y conserva el error', async () => {
    fallarPut = true;
    const usuario = userEvent.setup();
    await montarLista();
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));

    expect(await within(dialogo).findByText('Failed to fetch')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        peticiones.filter(
          (peticion) =>
            peticion.metodo === 'DELETE' &&
            peticion.url.includes('/modelos-ia/paquetes/paquete-prueba'),
        ),
      ).toHaveLength(1),
    );
  });

  it('no duplica la subida con dos envíos seguidos', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const cierre = diferir();
    retenerCierre = cierre.promesa;
    liberarCierre = cierre.liberar;
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    const enviar = within(dialogo).getByRole('button', { name: 'Subir modelo' });
    fireEvent.click(enviar);
    fireEvent.click(enviar);

    await waitFor(() =>
      expect(
        peticiones.filter(
          (peticion) => peticion.metodo === 'POST' && peticion.url.endsWith('/modelos-ia/paquetes'),
        ),
      ).toHaveLength(1),
    );
    liberarCierre?.();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Subir modelo' })).not.toBeInTheDocument(),
    );
  });

  it('bloquea el cierre y las otras operaciones mientras sube', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const cierre = diferir();
    retenerCierre = cierre.promesa;
    liberarCierre = cierre.liberar;
    const dialogo = await prepararSubida(usuario, archivoFalso('paquete.zip', 1024));

    await usuario.click(within(dialogo).getByRole('button', { name: 'Subir modelo' }));
    await waitFor(() =>
      expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toBeDisabled(),
    );

    await usuario.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Subir modelo' })).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: 'Activar', hidden: true })[0]).toBeDisabled();

    liberarCierre?.();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Subir modelo' })).not.toBeInTheDocument(),
    );
  });
});

describe('activación', () => {
  it('muestra el estado actual y el seleccionado y activa solo al confirmar', async () => {
    const usuario = userEvent.setup();
    await montarLista();

    expect(peticiones.some((peticion) => peticion.url.endsWith('/activar'))).toBe(false);
    await usuario.click(screen.getByRole('button', { name: 'Activar' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Activar modelo' });
    expect(within(dialogo).getByText('Modelo activo actualmente')).toBeInTheDocument();
    expect(within(dialogo).getAllByText('idi-086 v1.0').length).toBeGreaterThan(0);
    expect(within(dialogo).getAllByText('idi-086 v0.9').length).toBeGreaterThan(0);

    await usuario.click(within(dialogo).getByRole('button', { name: 'Confirmar activación' }));

    expect(await screen.findByText('Se activó idi-086 v0.9.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Activar modelo' })).not.toBeInTheDocument(),
    );
    const fila = screen.getByRole('row', { name: /v0\.9/ });
    expect(within(fila).getByText('Activo')).toBeInTheDocument();
  });

  it('muestra el error real y consulta el estado; avisa si no puede confirmarlo', async () => {
    fallarActivacion = true;
    const usuario = userEvent.setup();
    await montarLista();
    const consultasIniciales = peticiones.filter((peticion) => peticion.metodo === 'GET').length;

    await usuario.click(screen.getByRole('button', { name: 'Activar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Activar modelo' });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Confirmar activación' }));

    expect(
      await within(dialogo).findByText('No se encontró el modelo solicitado.'),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText(/No se pudo confirmar el estado activo/i)).toBeInTheDocument();
    expect(peticiones.filter((peticion) => peticion.metodo === 'GET').length).toBeGreaterThan(
      consultasIniciales,
    );
    expect(screen.getByRole('dialog', { name: 'Activar modelo' })).toBeInTheDocument();
  });

  it('bloquea el cierre y las nuevas operaciones mientras activa', async () => {
    const usuario = userEvent.setup();
    await montarLista();
    const activacion = diferir();
    retenerActivacion = activacion.promesa;
    liberarActivacion = activacion.liberar;

    await usuario.click(screen.getByRole('button', { name: 'Activar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Activar modelo' });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Confirmar activación' }));

    expect(await within(dialogo).findByText('Activando modelo…')).toBeInTheDocument();
    // El listado no cambia de modelo activo hasta que el servidor confirma.
    const fila = screen.getByRole('row', { name: /v0\.9/, hidden: true });
    expect(within(fila).getByText('Inactivo')).toBeInTheDocument();
    await usuario.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Activar modelo' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Subir modelo', hidden: true })).toBeDisabled();

    liberarActivacion?.();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Activar modelo' })).not.toBeInTheDocument(),
    );
  });
});
