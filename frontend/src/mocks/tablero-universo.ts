/**
 * Demo sintética del tablero administrativo (solo DEV con `VITE_MSW=demo`).
 *
 * Un único universo de eventos con instantes UTC fijos; cada rango (7/30/90 días) se
 * deriva de él con las mismas reglas del backend: días civiles de `America/Guayaquil`
 * (UTC-5, sin horario de verano), hoy incluido y parcial, eventos futuros excluidos.
 * Reloj fijo, sin `Math.random` y sin depender de la zona del navegador. Todos los datos
 * son sintéticos; ningún identificador ni persona proviene de producción.
 */
import type { ActividadTablero } from '../api/tablero';
import type { EscenarioApi } from './handlers';

export type EscenarioTablero =
  | EscenarioApi
  | 'sinActividad'
  | 'saludDesconocida'
  | 'degradado'
  | 'escaso'
  | 'abundante'
  | 'desconocido'
  | 'incoherente';

/** Instante «ahora» de la demo: 15 dic 2026, 02:32 en Guayaquil. */
export const RELOJ_DEMO = '2026-12-15T07:32:00Z';
export const ZONA_DEMO = 'America/Guayaquil';

const MS_HORA = 3_600_000;
const MS_DIA = 24 * MS_HORA;
const DESFASE_MS = 5 * MS_HORA;

interface Evento {
  accion: string;
  /** Instante UTC en milisegundos. */
  t: number;
  /** Multiplicidad: evita materializar cientos de miles de filas idénticas. */
  n: number;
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
  { accion: 'AUTH.SESSION_END', peso: 1 },
  { accion: 'EXPORT.DATASET_EXPORT', peso: 1 },
];

const PERFIL_DIAS = [12, 8, 3, 17, 9, 14, 6];

/** Ruido determinista en [0, 1); no depende de Math.random ni del orden de llamadas. */
function ruido(semilla: number): number {
  const valor = Math.sin(semilla * 12.9898) * 43758.5453;
  return valor - Math.floor(valor);
}

export const AHORA = Date.parse(RELOJ_DEMO);

function diaLocal(t: number): string {
  return new Date(t - DESFASE_MS).toISOString().slice(0, 10);
}

function medianocheLocalUtc(fecha: string): number {
  return Date.parse(`${fecha}T00:00:00Z`) + DESFASE_MS;
}

function sumarDiasCiviles(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * MS_DIA).toISOString().slice(0, 10);
}

function elegirAccion(semilla: number): string {
  const pesoTotal = ACCIONES.reduce((suma, accion) => suma + accion.peso, 0);
  const punto = ruido(semilla) * pesoTotal;
  let acumulado = 0;
  for (const candidata of ACCIONES) {
    acumulado += candidata.peso;
    if (punto <= acumulado) return candidata.accion;
  }
  return ACCIONES[0]?.accion ?? 'AUTH.SESSION_START';
}

/** 90 días civiles (17 sep – 15 dic de 2026) con hoy parcial y casos de borde fijos. */
function construirUniverso(): Evento[] {
  const eventos: Evento[] = [];
  const hoy = diaLocal(AHORA);
  for (let atras = 89; atras >= 0; atras -= 1) {
    const fecha = sumarDiasCiviles(hoy, -atras);
    const inicio = medianocheLocalUtc(fecha);
    const base = PERFIL_DIAS[atras % PERFIL_DIAS.length] ?? 0;
    const cantidad = atras === 0 ? 4 : Math.max(0, base + Math.round((ruido(atras) - 0.5) * 6));
    for (let indice = 0; indice < cantidad; indice += 1) {
      // Hoy solo llegan eventos anteriores a 02:30 locales (el reloj marca 02:32).
      const horaMax = atras === 0 ? 2 : 24;
      const minutoMax = atras === 0 ? 30 : 60;
      const hora = Math.floor(ruido(atras * 53 + indice * 17) * horaMax);
      const minuto = Math.floor(ruido(atras * 71 + indice * 13) * minutoMax);
      eventos.push({
        accion: elegirAccion(atras * 97 + indice * 31),
        t: inicio + hora * MS_HORA + minuto * 60_000,
        n: 1,
      });
    }
  }
  // Todo tipo habitual aparece al menos dos veces en los últimos siete días: el evento
  // único posterior es entonces el menos frecuente y queda fuera del ranking de diez.
  ACCIONES.forEach(({ accion }, indice) => {
    eventos.push({ accion, t: Date.parse('2026-12-13T15:00:00Z') + indice * 60_000, n: 2 });
  });
  eventos.push(
    // Borde de medianoche local del 9 dic: 23:59:59 del 8 y 00:00:00 del 9.
    { accion: 'FILES.IMAGE_READ', t: Date.parse('2026-12-09T04:59:59Z'), n: 1 },
    { accion: 'FILES.IMAGE_READ', t: Date.parse('2026-12-09T05:00:00Z'), n: 1 },
    // 14 dic, 21:00 locales.
    { accion: 'AUTH.SESSION_START', t: Date.parse('2026-12-15T02:00:00Z'), n: 1 },
    // Último evento global y el tipo menos frecuente: no entra al ranking de 10.
    { accion: 'AUTH.PASSWORD_RESET', t: Date.parse('2026-12-15T07:30:00Z'), n: 1 },
    // Posterior al reloj: nunca debe contarse.
    { accion: 'AUTH.SESSION_START', t: Date.parse('2026-12-15T08:00:00Z'), n: 1 },
  );
  return eventos;
}

const UNIVERSO = construirUniverso();

const ACCIONES_ABUNDANTES = [
  'AUTH.SESSION_START',
  'CLINICAL.RECORD_UPDATE',
  'FILES.IMAGE_READ',
  'PATIENTS.RECORD_READ',
  'RESEARCH.RECORD_READ',
  'ADMIN.RECORD_READ',
  'ADMIN.RIGHTS_REQUEST_READ',
  'RESEARCH.DATASET_READ',
  'INFERENCE.INFERENCE_DECISION',
  'ADMIN.USER_ROLE_CHANGE',
  'BILLING.INVOICE_CREATE',
  'SCHEDULER.JOB_RUN',
  'LEGACY.SYNC_FULL',
  'EXPORT.DATASET_EXPORT',
];

function universoAbundante(): Evento[] {
  const eventos: Evento[] = [];
  ACCIONES_ABUNDANTES.forEach((accion, indice) => {
    eventos.push({
      accion,
      t: Date.parse('2026-12-11T15:00:00Z') + indice * 60_000,
      n: indice === 0 ? 120_000 : Math.round(9000 / (indice + 1)) + 7,
    });
    eventos.push({ accion, t: Date.parse('2026-12-14T16:00:00Z') + indice * 60_000, n: 3 });
  });
  return eventos;
}

function universoDesconocido(): Evento[] {
  return [
    ...UNIVERSO,
    { accion: 'NUEVO.EVENTO_ALFA', t: Date.parse('2026-12-14T15:00:00Z'), n: 5 },
    { accion: 'OTRO.EVENTO_BETA', t: Date.parse('2026-12-14T16:00:00Z'), n: 3 },
    { accion: 'NUEVO.EVENTO_GAMA', t: Date.parse('2026-12-13T16:00:00Z'), n: 2 },
  ];
}

function universoEscaso(): Evento[] {
  return [{ accion: 'AUTH.SESSION_START', t: Date.parse('2026-12-12T15:00:00Z'), n: 1 }];
}

export function universoDe(escenario: EscenarioTablero): Evento[] {
  switch (escenario) {
    case 'vacio':
    case 'sinActividad':
      return [];
    case 'escaso':
      return universoEscaso();
    case 'abundante':
      return universoAbundante();
    case 'desconocido':
      return universoDesconocido();
    default:
      return UNIVERSO;
  }
}

/** Agrega el universo con las mismas reglas que el backend (`_agregar_actividad`). */
export function agregarActividad(
  eventos: readonly Evento[],
  dias: number,
  asOf: number = AHORA,
): ActividadTablero {
  const hasta = diaLocal(asOf);
  const desde = sumarDiasCiviles(hasta, -(dias - 1));
  const inicio = medianocheLocalUtc(desde);
  const porAccion = new Map<string, { total: number; ultima: number }>();
  const porModulo = new Map<string, number>();
  const porDia = new Map<string, number>();
  let total = 0;
  let ultimaGlobal = 0;

  for (const evento of eventos) {
    if (evento.t < inicio || evento.t > asOf) continue;
    total += evento.n;
    ultimaGlobal = Math.max(ultimaGlobal, evento.t);
    const accion = porAccion.get(evento.accion) ?? { total: 0, ultima: 0 };
    accion.total += evento.n;
    accion.ultima = Math.max(accion.ultima, evento.t);
    porAccion.set(evento.accion, accion);
    const modulo = evento.accion.split('.')[0] || 'OTRO';
    porModulo.set(modulo, (porModulo.get(modulo) ?? 0) + evento.n);
    const dia = diaLocal(evento.t);
    porDia.set(dia, (porDia.get(dia) ?? 0) + evento.n);
  }

  const acciones = [...porAccion.entries()].sort(
    (a, b) => b[1].total - a[1].total || b[1].ultima - a[1].ultima || a[0].localeCompare(b[0]),
  );
  return {
    periodo: {
      dias,
      zona_horaria: ZONA_DEMO,
      desde,
      hasta,
      consultado_en: new Date(asOf).toISOString().replace('.000Z', 'Z'),
      ultimo_dia_en_curso: true,
    },
    total_eventos: total,
    total_tipos_evento: acciones.length,
    ultima_actividad: total > 0 ? new Date(ultimaGlobal).toISOString().replace('.000Z', 'Z') : null,
    actividad: acciones.slice(0, 10).map(([accion, datos]) => ({
      accion,
      total: datos.total,
      ultima: new Date(datos.ultima).toISOString().replace('.000Z', 'Z'),
    })),
    actividad_modulo: [...porModulo.entries()]
      .map(([modulo, subtotal]) => ({ modulo, total: subtotal }))
      .sort((a, b) => b.total - a.total || a.modulo.localeCompare(b.modulo)),
    actividad_diaria: Array.from({ length: dias }, (_, indice) => {
      const fecha = sumarDiasCiviles(desde, indice);
      return { fecha, total: porDia.get(fecha) ?? 0 };
    }),
  };
}
