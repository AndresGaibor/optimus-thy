/**
 * Handlers MSW del tablero administrativo (solo DEV con `VITE_MSW=demo`). Los datos
 * provienen de `tablero-universo.ts`; todo es sintético.
 */
import { delay, http, HttpResponse } from 'msw';
import type { ActividadTablero, ServicioTablero, TableroAdministrador } from '../api/tablero';
import type { EscenarioApi } from './handlers';
import {
  agregarActividad,
  RELOJ_DEMO,
  universoDe,
  type EscenarioTablero,
} from './tablero-universo';

export { RELOJ_DEMO, type EscenarioTablero };

const VOLUMEN_NORMAL = {
  pacientes: 1284,
  casos: 967,
  imagenes: 3421,
  inferencias: 1890,
  usuarios: 47,
};

function volumenDe(escenario: EscenarioTablero): TableroAdministrador['volumen'] {
  if (escenario === 'vacio') {
    return { pacientes: 0, casos: 0, imagenes: 0, inferencias: 0, usuarios: 0 };
  }
  if (escenario === 'escaso') {
    return { pacientes: 38, casos: 27, imagenes: 41, inferencias: 19, usuarios: 4 };
  }
  if (escenario === 'abundante') {
    return {
      pacientes: 184_302,
      casos: 96_740,
      imagenes: 1_203_421,
      inferencias: 890_190,
      usuarios: 1247,
    };
  }
  return VOLUMEN_NORMAL;
}

function serviciosDe(escenario: EscenarioTablero): ServicioTablero[] {
  if (escenario === 'saludDesconocida') return [];
  if (escenario === 'degradado') {
    return [
      { nombre: 'base_datos', estado: 'ok' },
      {
        nombre: 'servicio_ia',
        estado: 'degradado',
        detalle: 'El servicio de inferencia responde con lentitud.',
      },
      {
        nombre: 'almacenamiento',
        estado: 'caido',
        detalle: 'El almacenamiento de imágenes no responde.',
      },
    ];
  }
  return [
    { nombre: 'base_datos', estado: 'ok' },
    { nombre: 'servicio_ia', estado: 'ok' },
    { nombre: 'almacenamiento', estado: 'ok' },
  ];
}

/** Respuesta de `/administrador/tablero/actividad` para un escenario. */
export function respuestaActividad(dias: number, escenario: EscenarioTablero): ActividadTablero {
  const datos = agregarActividad(universoDe(escenario), dias);
  // Escenario de contrato roto: el total no coincide con la suma diaria.
  return escenario === 'incoherente' ? { ...datos, total_eventos: datos.total_eventos + 1 } : datos;
}

/** Respuesta de `/administrador/tablero` para un escenario. */
export function respuestaGlobal(dias: number, escenario: EscenarioTablero): TableroAdministrador {
  return {
    ...respuestaActividad(dias, escenario),
    volumen: volumenDe(escenario),
    servicios: serviciosDe(escenario),
    servicios_comprobados_en: serviciosDe(escenario).length ? RELOJ_DEMO : null,
  };
}

/** Universo sintético estable para las pruebas de siete días. */
export const tableroOk: TableroAdministrador = respuestaGlobal(7, 'ok');

type RutaTablero = 'global' | 'actividad';

/** Regla de la demo: se consume en la primera petición que la cumple. */
export interface ReglaTablero {
  ruta?: RutaTablero;
  dias?: number;
  /** Estado HTTP forzado; sin él se responde con datos. */
  estado?: number;
  /** Falla de red (`Failed to fetch`) en lugar de una respuesta. */
  red?: boolean;
  /** Retiene la respuesta hasta `liberar(idRetencion)`. */
  retener?: string;
  escenario?: EscenarioTablero;
}

export interface PeticionTablero {
  ruta: RutaTablero;
  dias: number;
}

/** Control expuesto en `window.__tableroDemo` para que Playwright secuencie respuestas. */
export interface ControlTablero {
  reglas: ReglaTablero[];
  peticiones: PeticionTablero[];
  liberar: (idRetencion: string) => void;
}

declare global {
  interface Window {
    __tableroDemo?: ControlTablero;
    /** Reglas iniciales, inyectadas con `addInitScript` antes de arrancar la app. */
    __tableroPrograma?: ReglaTablero[];
  }
}

function errorApi(estado: number): Response {
  const codigos: Record<number, string> = { 401: 'unauthenticated', 403: 'forbidden' };
  return HttpResponse.json(
    {
      error: { code: codigos[estado] ?? 'internal_error', message: 'Respuesta simulada' },
      request_id: 'demo',
    },
    { status: estado },
  );
}

/** Handlers del tablero: totales y salud en `/administrador/tablero`, actividad aparte. */
export function crearHandlerTablero(escenarioBase: EscenarioApi = 'ok') {
  const retenciones = new Map<string, { promesa: Promise<void>; liberar: () => void }>();
  const retencion = (idRetencion: string) => {
    let existente = retenciones.get(idRetencion);
    if (!existente) {
      let liberar = () => {};
      const promesa = new Promise<void>((resolver) => {
        liberar = resolver;
      });
      existente = { promesa, liberar };
      retenciones.set(idRetencion, existente);
    }
    return existente;
  };
  const control: ControlTablero = {
    reglas: [...(window.__tableroPrograma ?? [])],
    peticiones: [],
    liberar: (idRetencion) => retencion(idRetencion).liberar(),
  };
  window.__tableroDemo = control;

  const atender = async (ruta: RutaTablero, request: Request): Promise<Response> => {
    const parametros = new URL(request.url).searchParams;
    const dias = Math.min(90, Math.max(1, Number(parametros.get('dias') ?? 7)));
    control.peticiones.push({ ruta, dias });
    const indice = control.reglas.findIndex(
      (regla) =>
        (regla.ruta === undefined || regla.ruta === ruta) &&
        (regla.dias === undefined || regla.dias === dias),
    );
    const regla = indice >= 0 ? control.reglas.splice(indice, 1)[0] : undefined;
    if (regla?.retener) await retencion(regla.retener).promesa;
    else await delay(120);
    if (regla?.red) return HttpResponse.error();
    if (regla?.estado) return errorApi(regla.estado);

    const solicitado =
      regla?.escenario ?? (parametros.get('escenario') as EscenarioTablero | null) ?? escenarioBase;
    if (solicitado === 'noAutenticado' || solicitado === 'sesionExpirada') return errorApi(401);
    if (solicitado === 'sinPermiso') return errorApi(403);
    if (solicitado === 'error') return errorApi(500);
    return ruta === 'global'
      ? HttpResponse.json(respuestaGlobal(dias, solicitado))
      : HttpResponse.json(respuestaActividad(dias, solicitado));
  };

  return [
    http.get(/\/administrador\/tablero\/actividad(?:\?.*)?$/, ({ request }) =>
      atender('actividad', request),
    ),
    http.get(/\/administrador\/tablero(?:\?.*)?$/, ({ request }) => atender('global', request)),
  ];
}
