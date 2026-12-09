import { API_URL, client } from './client';
import type { components } from './schema';

export type ModeloIA = components['schemas']['ModeloOut'];

/** Etapas que puede anunciar una subida por trozos. */
export type EtapaSubida = 'preparando' | 'transfiriendo' | 'procesando';

/** Avance del procesamiento en el servidor tras recibir el último trozo. */
export interface ProgresoServidor {
  porcentaje: number;
  detalle: string;
}

/** Etapa técnica donde falló la petición, para no reconciliar rechazos definitivos. */
export type FaseSubida = 'inicio' | 'transferencia' | 'cierre';

/**
 * Fallo tipado de una subida. `incierto` solo es verdadero cuando la respuesta se perdió:
 * un rechazo HTTP explícito nunca se reconcilia como registro exitoso.
 */
export class FalloSubidaModelo extends Error {
  readonly incierto: boolean;
  readonly fase: FaseSubida;

  constructor(mensaje: string, opciones: { incierto: boolean; fase: FaseSubida }) {
    super(mensaje);
    this.name = 'FalloSubidaModelo';
    this.incierto = opciones.incierto;
    this.fase = opciones.fase;
  }
}

async function pedir(url: string, init: RequestInit, fase: FaseSubida): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (fallo) {
    throw new FalloSubidaModelo(
      fallo instanceof Error && fallo.message ? fallo.message : 'La conexión se interrumpió.',
      { incierto: true, fase },
    );
  }
}

async function rechazo(respuesta: Response, fase: FaseSubida): Promise<FalloSubidaModelo> {
  const error = await falloDe(respuesta);
  return new FalloSubidaModelo(error.message, { incierto: false, fase });
}

// Los paquetes de pesos pesan ~400 MB y ni el borde nginx ni Cloudflare aceptan
// un cuerpo tan grande: se envían en trozos que el backend ensambla.
const TROZO = 25 * 1024 * 1024;

async function falloDe(respuesta: Response): Promise<Error> {
  try {
    const cuerpo = (await respuesta.json()) as { error?: { message?: string } };
    return new Error(cuerpo.error?.message ?? `Error ${respuesta.status}`);
  } catch {
    return new Error(`Error ${respuesta.status}`);
  }
}

function mensajeEstructurado(error: unknown, porDefecto: string): Error {
  const cuerpo = error as { error?: { message?: string } } | undefined;
  return new Error(cuerpo?.error?.message ?? porDefecto);
}

export async function listarModelos(): Promise<ModeloIA[]> {
  const { data, error } = await client.GET('/modelos-ia');
  if (error || !data) throw new Error('No se pudieron cargar los modelos de IA.');
  return data;
}

/** Limpieza best-effort; nunca oculta el error original de la subida. */
async function limpiarSubida(id: string): Promise<void> {
  try {
    await fetch(`${API_URL}/modelos-ia/paquetes/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
  } catch {
    // Sin conexión no hay nada más que hacer; el backend expira la carpeta.
  }
}

/** Consulta el avance del servidor cada 1,5 s; ignora 404 y fallos de red. Devuelve cómo detenerlo. */
function sondearProgreso(id: string, alAvanzar: (datos: ProgresoServidor) => void): () => void {
  const temporizador = setInterval(() => {
    void (async () => {
      try {
        const respuesta = await fetch(`${API_URL}/modelos-ia/paquetes/${id}/estado`, {
          credentials: 'include',
        });
        if (!respuesta.ok) return;
        const { porcentaje, detalle } = (await respuesta.json()) as ProgresoServidor;
        alAvanzar({ porcentaje, detalle });
      } catch {
        // Sin respuesta se conserva el último avance conocido.
      }
    })();
  }, 1500);
  return () => clearInterval(temporizador);
}

export async function subirModelo(
  archivo: File,
  nombre: string,
  version: string,
  alAvanzar?: (fraccion: number, bytes: number) => void,
  alCambiarEtapa?: (etapa: EtapaSubida) => void,
  alProgresoServidor?: (datos: ProgresoServidor) => void,
): Promise<ModeloIA> {
  const datos = new FormData();
  datos.append('nombre', nombre);
  datos.append('version', version);
  alCambiarEtapa?.('preparando');
  const inicio = await pedir(
    `${API_URL}/modelos-ia/paquetes`,
    {
      method: 'POST',
      body: datos,
      credentials: 'include',
    },
    'inicio',
  );
  if (!inicio.ok) throw await rechazo(inicio, 'inicio');
  const { id } = (await inicio.json()) as { id: string };

  try {
    alCambiarEtapa?.('transfiriendo');
    for (let indice = 0, desde = 0; desde < archivo.size; indice += 1, desde += TROZO) {
      const trozo = archivo.slice(desde, Math.min(desde + TROZO, archivo.size));
      const respuesta = await pedir(
        `${API_URL}/modelos-ia/paquetes/${id}/trozos/${indice}`,
        {
          method: 'PUT',
          body: trozo,
          headers: { 'Content-Type': 'application/octet-stream' },
          credentials: 'include',
        },
        'transferencia',
      );
      if (!respuesta.ok) throw await rechazo(respuesta, 'transferencia');
      const enviados = Math.min(desde + trozo.size, archivo.size);
      alAvanzar?.(enviados / archivo.size, enviados);
    }
    alCambiarEtapa?.('procesando');
    const detenerSondeo = alProgresoServidor ? sondearProgreso(id, alProgresoServidor) : undefined;
    let cierre: Response;
    try {
      cierre = await pedir(
        `${API_URL}/modelos-ia/paquetes/${id}/cerrar`,
        { method: 'POST', credentials: 'include' },
        'cierre',
      );
    } finally {
      detenerSondeo?.();
    }
    if (!cierre.ok) throw await rechazo(cierre, 'cierre');
    try {
      return (await cierre.json()) as ModeloIA;
    } catch {
      throw new FalloSubidaModelo('La respuesta del servidor se perdió al cerrar el paquete.', {
        incierto: true,
        fase: 'cierre',
      });
    }
  } catch (fallo) {
    // Si la transferencia o el cierre fallan, se libera la carpeta del paquete.
    await limpiarSubida(id);
    throw fallo;
  }
}

export async function activarModelo(id: string): Promise<ModeloIA> {
  const { data, error } = await client.POST('/modelos-ia/{id}/activar', {
    params: { path: { id } },
  });
  if (error || !data) throw mensajeEstructurado(error, 'No se pudo activar el modelo de IA.');
  return data;
}
