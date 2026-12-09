import { delay, http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';

export type EscenarioTablero = EscenarioApi | 'escaso' | 'abundante' | 'degradado';

export interface TableroOut {
  /** Eventos del mismo universo y período que la serie y el ranking. */
  total_eventos: number;
  volumen: {
    pacientes: number;
    casos: number;
    imagenes: number;
    inferencias: number;
    usuarios: number;
  };
  actividad: { accion: string; total: number; ultima: string }[];
  actividad_modulo: { modulo: string; total: number }[];
  actividad_diaria: { fecha: string; total: number }[];
  servicios: {
    nombre: 'base_datos' | 'servicio_ia' | 'almacenamiento';
    estado: 'ok' | 'degradado' | 'caido';
    detalle?: string;
  }[];
}

interface Evento {
  accion: string;
  ocurrido_en: Date;
}

const ACCIONES: { accion: string; peso: number }[] = [
  { accion: 'AUTH.SESSION_START', peso: 30 },
  { accion: 'CLINICAL.RECORD_UPDATE', peso: 16 },
  { accion: 'FILES.IMAGE_READ', peso: 12 },
  { accion: 'PATIENTS.PATIENT_READ', peso: 10 },
  { accion: 'INFERENCE.INFERENCE_REQUEST', peso: 8 },
  { accion: 'INFERENCE.INFERENCE_READ', peso: 7 },
  { accion: 'ADMIN.USER_UPDATE', peso: 5 },
  { accion: 'RESEARCH.DATASET_READ', peso: 4 },
  { accion: 'ADMIN.RIGHTS_REQUEST_READ', peso: 3 },
  { accion: 'AUDIT.AUDIT_READ', peso: 2 },
];

const PERFIL_DIAS = [12, 8, 0, 17, 9, 14, 6];

/** Ruido determinista en [0, 1); no depende de Math.random ni del orden de llamadas. */
function ruido(semilla: number): number {
  const valor = Math.sin(semilla * 12.9898) * 43758.5453;
  return valor - Math.floor(valor);
}

function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function fechaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: Date, dias: number): Date {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function construirEventos(ancla: Date): Evento[] {
  const eventos: Evento[] = [];
  const pesoTotal = ACCIONES.reduce((suma, accion) => suma + accion.peso, 0);

  for (let dia = 89; dia >= 0; dia -= 1) {
    const fecha = sumarDias(ancla, -dia);
    const base = PERFIL_DIAS[dia % PERFIL_DIAS.length] ?? 0;
    const totalDia = Math.max(0, base + Math.round((ruido(dia) - 0.5) * 6));
    const disponible = ACCIONES.map(({ accion, peso }) => ({
      accion,
      restante: (totalDia * peso) / pesoTotal,
    }));

    for (let indice = 0; indice < totalDia; indice += 1) {
      const punto = ruido(dia * 97 + indice * 31) * pesoTotal;
      let acumulado = 0;
      let elegida = disponible[disponible.length - 1]?.accion ?? ACCIONES[0]!.accion;
      for (const candidata of disponible) {
        acumulado += candidata.restante;
        if (punto <= acumulado) {
          elegida = candidata.accion;
          break;
        }
      }
      const hora = Math.floor(ruido(dia * 53 + indice * 17) * 24);
      const minuto = Math.floor(ruido(dia * 71 + indice * 13) * 60);
      const ocurrido = new Date(fecha);
      ocurrido.setHours(hora, minuto, 0, 0);
      eventos.push({ accion: elegida, ocurrido_en: ocurrido });
    }
  }

  return eventos;
}

const ANCLA = inicioDelDia(new Date());
const EVENTOS = construirEventos(ANCLA);

function eventosDelPeriodo(dias: number, escenario: EscenarioTablero): Evento[] {
  const desde = sumarDias(ANCLA, -(dias - 1));
  const delPeriodo = EVENTOS.filter((evento) => evento.ocurrido_en >= desde);
  if (escenario === 'vacio') return [];
  if (escenario === 'escaso') return delPeriodo.filter((_, indice) => indice % 5 === 0);
  if (escenario === 'abundante') {
    return Array.from({ length: 3 }, () => delPeriodo).flat();
  }
  return delPeriodo;
}

function agregar(dias: number, escenario: EscenarioTablero): TableroOut {
  const eventos = eventosDelPeriodo(dias, escenario);
  const porAccion = new Map<string, { total: number; ultima: Date }>();
  const porModulo = new Map<string, number>();
  const porDia = new Map<string, number>();

  for (const evento of eventos) {
    const accion = porAccion.get(evento.accion) ?? { total: 0, ultima: evento.ocurrido_en };
    accion.total += 1;
    if (evento.ocurrido_en > accion.ultima) accion.ultima = evento.ocurrido_en;
    porAccion.set(evento.accion, accion);

    const modulo = evento.accion.split('.')[0] ?? 'OTRO';
    porModulo.set(modulo, (porModulo.get(modulo) ?? 0) + 1);
    const dia = fechaLocal(evento.ocurrido_en);
    porDia.set(dia, (porDia.get(dia) ?? 0) + 1);
  }

  const actividad = [...porAccion.entries()]
    .map(([accion, datos]) => ({
      accion,
      total: datos.total,
      ultima: datos.ultima.toISOString(),
    }))
    .sort((a, b) => b.total - a.total || a.accion.localeCompare(b.accion));

  const actividadDiaria = Array.from({ length: dias }, (_, indice) => {
    const fecha = sumarDias(ANCLA, -(dias - 1 - indice));
    return { fecha: fechaLocal(fecha), total: porDia.get(fechaLocal(fecha)) ?? 0 };
  });

  const volumen =
    escenario === 'vacio'
      ? { pacientes: 0, casos: 0, imagenes: 0, inferencias: 0, usuarios: 0 }
      : escenario === 'escaso'
        ? { pacientes: 38, casos: 27, imagenes: 41, inferencias: 19, usuarios: 4 }
        : { pacientes: 1284, casos: 967, imagenes: 3421, inferencias: 1890, usuarios: 47 };

  const servicios: TableroOut['servicios'] =
    escenario === 'vacio'
      ? []
      : escenario === 'degradado'
        ? [
            { nombre: 'base_datos', estado: 'ok' },
            {
              nombre: 'servicio_ia',
              estado: 'degradado',
              detalle: 'Falta cargar el modelo BGAU-Net en el servicio de inferencia.',
            },
            {
              nombre: 'almacenamiento',
              estado: 'caido',
              detalle: 'El bucket de ecografías no responde a la comprobación de salud.',
            },
          ]
        : [
            { nombre: 'base_datos', estado: 'ok' },
            { nombre: 'servicio_ia', estado: 'ok' },
            { nombre: 'almacenamiento', estado: 'ok' },
          ];

  return {
    total_eventos: eventos.length,
    volumen,
    actividad,
    actividad_modulo: [...porModulo.entries()]
      .map(([modulo, total]) => ({ modulo, total }))
      .sort((a, b) => b.total - a.total || a.modulo.localeCompare(b.modulo)),
    actividad_diaria: actividadDiaria,
    servicios,
  };
}

/** Universo sintético estable para la captura de siete días. */
export const tableroOk: TableroOut = agregar(7, 'ok');

/** Handler sintético del tablero administrativo para el arnés de flujos. */
export function crearHandlerTablero(escenario: EscenarioApi = 'ok') {
  return http.get(/\/administrador\/tablero(?:\?.*)?$/, async ({ request }) => {
    const parametros = new URL(request.url).searchParams;
    const solicitado = (parametros.get('escenario') as EscenarioTablero | null) ?? escenario;
    await delay(solicitado === 'lento' ? 1500 : 180);
    const dias = Math.min(90, Math.max(1, Number(parametros.get('dias') ?? 7)));

    if (solicitado === 'cargando') await delay('infinite');
    if (solicitado === 'noAutenticado' || solicitado === 'sesionExpirada') {
      return HttpResponse.json(
        { error: { code: 'unauthenticated', message: 'No autenticado' }, request_id: 'demo' },
        { status: 401 },
      );
    }
    if (solicitado === 'sinPermiso' || solicitado === 'error') {
      return HttpResponse.json(
        { error: { code: 'internal_error', message: 'Error simulado' }, request_id: 'demo' },
        { status: solicitado === 'sinPermiso' ? 403 : 500 },
      );
    }

    return HttpResponse.json<TableroOut>(agregar(dias, solicitado));
  });
}
