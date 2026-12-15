import {
  ErrorTablero,
  type ActividadTablero,
  type DiasTablero,
  type TableroAdministrador,
} from '../../api/tablero';

/** Estado global: totales y salud; no depende del período de actividad. */
export type InstantaneaGlobal = Pick<
  TableroAdministrador,
  'volumen' | 'servicios' | 'servicios_comprobados_en'
> & { actualizadoEn: string; zonaHoraria: string };

export type BloqueoTablero = 'sesion' | 'permiso' | null;

export interface EstadoTablero {
  global: InstantaneaGlobal | null;
  /** Actividad visible; puede corresponder a un período distinto del solicitado. */
  actividad: ActividadTablero | null;
  diasSolicitados: DiasTablero;
  refrescando: boolean;
  cargandoActividad: boolean;
  /** Error de la carga global; con snapshot es un fallo de actualización. */
  errorGlobal: ErrorTablero | null;
  /** Error de la actividad del período solicitado. */
  errorActividad: ErrorTablero | null;
  bloqueo: BloqueoTablero;
}

export const INICIAL: EstadoTablero = {
  global: null,
  actividad: null,
  diasSolicitados: 7,
  refrescando: true,
  cargandoActividad: false,
  errorGlobal: null,
  errorActividad: null,
  bloqueo: null,
};

export function comoErrorTablero(error: unknown): ErrorTablero {
  return error instanceof ErrorTablero ? error : new ErrorTablero('red');
}

export function esAborto(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export interface AccionesTablero {
  actualizar: () => void;
  cambiarPeriodo: (dias: DiasTablero) => void;
  reintentarActividad: () => void;
}

/** Separa la respuesta completa en la instantánea global y la actividad del período. */
export function separarRespuesta(datos: TableroAdministrador): {
  global: InstantaneaGlobal;
  actividad: ActividadTablero;
} {
  const { volumen, servicios, servicios_comprobados_en, ...actividad } = datos;
  return {
    global: {
      volumen,
      servicios,
      servicios_comprobados_en,
      actualizadoEn: datos.periodo.consultado_en,
      zonaHoraria: datos.periodo.zona_horaria,
    },
    actividad,
  };
}

/** Fallo de una recarga global que además deja pendiente el período pedido. */
export function errorPeriodoPendiente(
  previo: EstadoTablero,
  fallo: ErrorTablero,
  sigueActividad: boolean,
): ErrorTablero | null {
  const pendiente = previo.actividad && previo.diasSolicitados !== previo.actividad.periodo.dias;
  return sigueActividad && pendiente ? fallo : null;
}

/** Cancela la petición anterior de un scope y devuelve el control de la nueva. */
export function nuevoControl(ref: { current: AbortController | null }): AbortController {
  ref.current?.abort();
  ref.current = new AbortController();
  return ref.current;
}
