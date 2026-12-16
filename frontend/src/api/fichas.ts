import { client } from './client';
import type { components } from './schema';

type Esquemas = components['schemas'];

/** Estado de ficha; tolera versiones antiguas del contrato sin `version_actual`. */
export type EstadoFicha = Omit<Esquemas['FichaEstadoOut'], 'version_actual'> & {
  version_actual?: number;
};
export type Ficha = Esquemas['FichaOut'];
export type CambiosFicha = Esquemas['FichaCambio'];

export interface VersionFicha {
  version: number;
  creado_en: string;
  autor_id: string | null;
  autor_nombre: string | null;
  campos_cambiados: string[];
  antes: Record<string, string | null> | null;
  despues: Record<string, string | null>;
}

export type ResultadoGuardadoFicha =
  | { ok: true; estado: EstadoFicha }
  | { ok: false; status: number; mensaje: string; codigo?: string };

/** Error tipado de cierre/reapertura para distinguir conflictos de versión. */
export class ErrorOperacionFicha extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string | undefined,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorOperacionFicha';
  }
}

function mensajeDelServidor(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const detalle = (error as Record<string, unknown>).error;
  if (!detalle || typeof detalle !== 'object') return null;
  const mensaje = (detalle as Record<string, unknown>).message;
  return typeof mensaje === 'string' && mensaje.trim() !== '' ? mensaje : null;
}

function codigoDelServidor(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const detalle = (error as Record<string, unknown>).error;
  if (!detalle || typeof detalle !== 'object') return undefined;
  const codigo = (detalle as Record<string, unknown>).code;
  return typeof codigo === 'string' ? codigo : undefined;
}

export async function obtenerEstadoFicha(casoId: string): Promise<EstadoFicha> {
  const { data, error } = await client.GET('/casos/{caso_id}/ficha', {
    params: { path: { caso_id: casoId } },
  });
  if (error || !data) throw new Error('No se pudo cargar el estado de la ficha.');
  return data as EstadoFicha;
}

export async function obtenerHistorialFicha(casoId: string): Promise<VersionFicha[]> {
  const { data, error } = await client.GET('/casos/{caso_id}/ficha/historial', {
    params: { path: { caso_id: casoId } },
  });
  if (error || !data) throw new Error('No se pudo cargar el historial de la ficha.');
  return data.items as unknown as VersionFicha[];
}

export async function actualizarFicha(
  casoId: string,
  cambios: CambiosFicha,
  versionEsperada?: number,
): Promise<ResultadoGuardadoFicha> {
  try {
    const body = {
      ...cambios,
      ...(versionEsperada === undefined ? {} : { version_esperada: versionEsperada }),
    };
    const { data, error, response } = await client.PATCH('/casos/{caso_id}/ficha', {
      params: { path: { caso_id: casoId } },
      body: body as CambiosFicha,
    });
    if (error || !data) {
      const codigo = codigoDelServidor(error);
      return {
        ok: false,
        status: response.status,
        mensaje: mensajeDelServidor(error) ?? 'No se pudo guardar la ficha clínica.',
        ...(codigo ? { codigo } : {}),
      };
    }
    return { ok: true, estado: data as EstadoFicha };
  } catch {
    return {
      ok: false,
      status: 0,
      mensaje: 'No se pudo confirmar el guardado de la ficha clínica.',
    };
  }
}

export async function cerrarFicha(casoId: string, versionEsperada?: number): Promise<EstadoFicha> {
  const { data, error, response } = await client.POST('/casos/{caso_id}/ficha/cerrar', {
    params: {
      path: { caso_id: casoId },
      ...(versionEsperada === undefined ? {} : { query: { version_esperada: versionEsperada } }),
    },
  });
  if (error || !data) {
    throw new ErrorOperacionFicha(
      response?.status ?? 0,
      codigoDelServidor(error),
      mensajeDelServidor(error) ?? 'No se pudo cerrar la ficha.',
    );
  }
  return data as EstadoFicha;
}

export async function reabrirFicha(casoId: string, versionEsperada?: number): Promise<EstadoFicha> {
  const { data, error, response } = await client.POST('/casos/{caso_id}/ficha/reabrir', {
    params: {
      path: { caso_id: casoId },
      ...(versionEsperada === undefined ? {} : { query: { version_esperada: versionEsperada } }),
    },
  });
  if (error || !data) {
    throw new ErrorOperacionFicha(
      response?.status ?? 0,
      codigoDelServidor(error),
      mensajeDelServidor(error) ?? 'No se pudo reabrir la ficha.',
    );
  }
  return data as EstadoFicha;
}
