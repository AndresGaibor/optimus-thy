import { delay, http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';

export interface TableroOut {
  volumen: {
    pacientes: number;
    casos: number;
    imagenes: number;
    inferencias: number;
    usuarios: number;
  };
  actividad: { accion: string; total: number; ultima: string }[];
  servicios: {
    nombre: 'base_datos' | 'servicio_ia' | 'almacenamiento';
    estado: 'ok' | 'degradado' | 'caido';
  }[];
}

export const tableroOk: TableroOut = {
  volumen: { pacientes: 1284, casos: 967, imagenes: 3421, inferencias: 1890, usuarios: 47 },
  actividad: [
    { accion: 'AUTH.SESSION_START', total: 214, ultima: '2026-11-29T08:45:00Z' },
    { accion: 'CLINICAL.RECORD_UPDATE', total: 96, ultima: '2026-11-29T08:12:00Z' },
    { accion: 'ADMIN.RIGHTS_REQUEST_READ', total: 7, ultima: '2026-11-28T16:30:00Z' },
    { accion: 'ACCION.DESCONOCIDA', total: 2, ultima: '2026-11-28T09:10:00Z' },
  ],
  servicios: [
    { nombre: 'base_datos', estado: 'ok' },
    { nombre: 'servicio_ia', estado: 'degradado' },
    { nombre: 'almacenamiento', estado: 'ok' },
  ],
};

/** Handler sintético del tablero administrativo para el arnés de flujos. */
export function crearHandlerTablero(escenario: EscenarioApi) {
  return http.get(/\/(?:api\/)?administrador\/tablero(?:\?.*)?$/, async () => {
    if (escenario === 'cargando') await delay('infinite');
    if (escenario === 'lento') await delay(1500);
    if (escenario === 'noAutenticado' || escenario === 'sesionExpirada') {
      return HttpResponse.json(
        { error: { code: 'unauthenticated', message: 'No autenticado' }, request_id: 'demo' },
        { status: 401 },
      );
    }
    if (escenario === 'sinPermiso' || escenario === 'error') {
      return HttpResponse.json(
        { error: { code: 'internal_error', message: 'Error simulado' }, request_id: 'demo' },
        { status: escenario === 'sinPermiso' ? 403 : 500 },
      );
    }
    if (escenario === 'vacio') {
      return HttpResponse.json<TableroOut>({
        volumen: { pacientes: 0, casos: 0, imagenes: 0, inferencias: 0, usuarios: 0 },
        actividad: [],
        servicios: [],
      });
    }
    return HttpResponse.json<TableroOut>(tableroOk);
  });
}
