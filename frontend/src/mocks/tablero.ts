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
  actividad_diaria: { fecha: string; total: number }[];
  servicios: {
    nombre: 'base_datos' | 'servicio_ia' | 'almacenamiento';
    estado: 'ok' | 'degradado' | 'caido';
  }[];
}

function hace(dias: number, horas = 0): string {
  return new Date(Date.now() - dias * 86_400_000 - horas * 3_600_000).toISOString();
}

function fechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

const hoy = new Date();
const actividadDiaria = [12, 8, 0, 17, 9, 14, 6].map((total, indice) => {
  const fecha = new Date(hoy);
  fecha.setDate(fecha.getDate() - (6 - indice));
  return { fecha: fechaLocal(fecha), total };
});

function actividadParaDias(dias: number): { fecha: string; total: number }[] {
  const patron = [12, 8, 0, 17, 9, 14, 6];
  return Array.from({ length: dias }, (_, indice) => {
    const fecha = new Date(hoy);
    fecha.setDate(fecha.getDate() - (dias - 1 - indice));
    return { fecha: fechaLocal(fecha), total: patron[indice % patron.length] ?? 0 };
  });
}

export const tableroOk: TableroOut = {
  volumen: { pacientes: 1284, casos: 967, imagenes: 3421, inferencias: 1890, usuarios: 47 },
  actividad: [
    { accion: 'AUTH.SESSION_START', total: 214, ultima: hace(0, 1) },
    { accion: 'CLINICAL.RECORD_UPDATE', total: 96, ultima: hace(0, 3) },
    { accion: 'FILES.IMAGE_READ', total: 44, ultima: hace(1, 2) },
    { accion: 'PATIENTS.PATIENT_READ', total: 39, ultima: hace(1, 5) },
    { accion: 'ADMIN.USER_UPDATE', total: 18, ultima: hace(2, 1) },
    { accion: 'INFERENCE.INFERENCE_READ', total: 12, ultima: hace(2, 4) },
    { accion: 'RESEARCH.DATASET_READ', total: 9, ultima: hace(3, 3) },
    { accion: 'ADMIN.RIGHTS_REQUEST_READ', total: 7, ultima: hace(4, 2) },
    { accion: 'AUDIT.AUDIT_READ', total: 5, ultima: hace(5, 1) },
    { accion: 'ACCION.DESCONOCIDA', total: 2, ultima: hace(6, 2) },
  ],
  actividad_diaria: actividadDiaria,
  servicios: [
    { nombre: 'base_datos', estado: 'ok' },
    { nombre: 'servicio_ia', estado: 'degradado' },
    { nombre: 'almacenamiento', estado: 'ok' },
  ],
};

/** Handler sintético del tablero administrativo para el arnés de flujos. */
export function crearHandlerTablero(escenario: EscenarioApi = 'ok') {
  return http.get(/\/administrador\/tablero(?:\?.*)?$/, async ({ request }) => {
    await delay(escenario === 'lento' ? 1500 : 250);
    const dias = Math.min(
      90,
      Math.max(1, Number(new URL(request.url).searchParams.get('dias') ?? 7)),
    );
    const serie = actividadParaDias(dias);
    const factor = Math.max(1, Math.round(dias / 7));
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
        actividad_diaria: serie.map((dia) => ({ ...dia, total: 0 })),
        servicios: [],
      });
    }
    return HttpResponse.json<TableroOut>({
      ...tableroOk,
      actividad: tableroOk.actividad.map((evento) => ({
        ...evento,
        total: evento.total * factor,
      })),
      actividad_diaria: serie,
    });
  });
}
