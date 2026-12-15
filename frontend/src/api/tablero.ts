import { API_URL } from './client';

export type DiasTablero = 7 | 30 | 90;

export interface PeriodoTablero {
  dias: number;
  /** Zona IANA con la que el backend calculó los días civiles. */
  zona_horaria: string;
  /** Primer día civil del rango (`AAAA-MM-DD`), inclusive. */
  desde: string;
  /** Último día civil del rango; es hoy en la zona indicada. */
  hasta: string;
  /** Instante UTC del snapshot. */
  consultado_en: string;
  ultimo_dia_en_curso: boolean;
}

export interface ActividadTablero {
  periodo: PeriodoTablero;
  total_eventos: number;
  /** Tipos de acción distintos antes de recortar el ranking a 10. */
  total_tipos_evento: number;
  /** Instante del evento más reciente de todo el universo; `null` sin eventos. */
  ultima_actividad: string | null;
  actividad: { accion: string; total: number; ultima: string | null }[];
  actividad_modulo: { modulo: string; total: number }[];
  actividad_diaria: { fecha: string; total: number }[];
}

export interface ServicioTablero {
  nombre: 'base_datos' | 'servicio_ia' | 'almacenamiento';
  estado: 'ok' | 'degradado' | 'caido';
  detalle?: string;
}

export interface TableroAdministrador extends ActividadTablero {
  volumen: {
    pacientes: number;
    casos: number;
    imagenes: number;
    inferencias: number;
    usuarios: number;
  };
  servicios: ServicioTablero[];
  /** Fin de la comprobación real de salud; `null` si no se comprobó. */
  servicios_comprobados_en: string | null;
}

export type TipoErrorTablero = 'red' | 'servidor' | 'sesion' | 'permiso' | 'datos';

/** Error con causa clasificada; el mensaje nunca incluye detalles internos. */
export class ErrorTablero extends Error {
  readonly tipo: TipoErrorTablero;

  constructor(tipo: TipoErrorTablero) {
    super(`tablero:${tipo}`);
    this.name = 'ErrorTablero';
    this.tipo = tipo;
  }
}

const FECHA_CIVIL = /^(\d{4})-(\d{2})-(\d{2})$/;

function esEnteroNoNegativo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
}

/** Días civiles consecutivos entre dos fechas ISO, o `null` si alguna es inválida. */
function diasEntre(desde: string, hasta: string): number | null {
  const a = FECHA_CIVIL.exec(desde);
  const b = FECHA_CIVIL.exec(hasta);
  if (!a || !b) return null;
  const inicio = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const fin = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  if (Number.isNaN(inicio) || Number.isNaN(fin)) return null;
  return Math.round((fin - inicio) / 86_400_000);
}

function fechaIsoValida(valor: string): boolean {
  const partes = FECHA_CIVIL.exec(valor);
  if (!partes) return false;
  const fecha = new Date(Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])));
  return fecha.toISOString().slice(0, 10) === valor;
}

/**
 * Comprueba las invariantes de la actividad: total = suma diaria = suma por módulo,
 * días civiles continuos y sin repetir, códigos únicos y ranking dentro del total.
 * Una violación es un error de datos: la pantalla no reconstruye cifras.
 */
export function validarActividad(datos: ActividadTablero, diasEsperados: number): void {
  const invalido = () => {
    throw new ErrorTablero('datos');
  };
  const { periodo, actividad_diaria: diaria, actividad_modulo: modulos, actividad } = datos;
  if (!periodo || periodo.dias !== diasEsperados) invalido();
  if (!fechaIsoValida(periodo.desde) || !fechaIsoValida(periodo.hasta)) invalido();
  if (diasEntre(periodo.desde, periodo.hasta) !== diasEsperados - 1) invalido();
  if (Number.isNaN(new Date(periodo.consultado_en).getTime())) invalido();
  if (!Array.isArray(diaria) || diaria.length !== diasEsperados) invalido();
  diaria.forEach((fila, indice) => {
    const esperada = diasEntre(periodo.desde, fila.fecha);
    if (!fechaIsoValida(fila.fecha) || esperada !== indice || !esEnteroNoNegativo(fila.total)) {
      invalido();
    }
  });
  if (diaria[diaria.length - 1]?.fecha !== periodo.hasta) invalido();
  if (!esEnteroNoNegativo(datos.total_eventos)) invalido();
  const sumaDiaria = diaria.reduce((suma, fila) => suma + fila.total, 0);
  if (sumaDiaria !== datos.total_eventos) invalido();
  if (
    !Array.isArray(modulos) ||
    new Set(modulos.map((fila) => fila.modulo)).size !== modulos.length
  ) {
    invalido();
  }
  if (!modulos.every((fila) => esEnteroNoNegativo(fila.total))) invalido();
  if (modulos.reduce((suma, fila) => suma + fila.total, 0) !== datos.total_eventos) invalido();
  if (
    !Array.isArray(actividad) ||
    new Set(actividad.map((fila) => fila.accion)).size !== actividad.length
  ) {
    invalido();
  }
  if (!actividad.every((fila) => esEnteroNoNegativo(fila.total))) invalido();
  if (actividad.reduce((suma, fila) => suma + fila.total, 0) > datos.total_eventos) invalido();
  if (
    !esEnteroNoNegativo(datos.total_tipos_evento) ||
    datos.total_tipos_evento < actividad.length
  ) {
    invalido();
  }
  if (datos.total_eventos === 0 && datos.ultima_actividad !== null) invalido();
  if (datos.total_eventos > 0 && Number.isNaN(new Date(datos.ultima_actividad ?? '').getTime())) {
    invalido();
  }
}

function validarGlobal(datos: TableroAdministrador): void {
  const { volumen, servicios } = datos;
  const claves = ['pacientes', 'casos', 'imagenes', 'inferencias', 'usuarios'] as const;
  if (!volumen || !claves.every((clave) => esEnteroNoNegativo(volumen[clave]))) {
    throw new ErrorTablero('datos');
  }
  if (!Array.isArray(servicios)) throw new ErrorTablero('datos');
}

async function pedir<T>(ruta: string, signal?: AbortSignal): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      credentials: 'include',
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ErrorTablero('red');
  }
  if (respuesta.status === 401) throw new ErrorTablero('sesion');
  if (respuesta.status === 403) throw new ErrorTablero('permiso');
  if (!respuesta.ok) throw new ErrorTablero('servidor');
  try {
    return (await respuesta.json()) as T;
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ErrorTablero('datos');
  }
}

function consulta(dias: number, escenario?: string | null): string {
  const parametros = new URLSearchParams({ dias: String(dias) });
  // El escenario solo existe en la demo con datos sintéticos (MSW, únicamente en DEV).
  if (escenario && import.meta.env.DEV) parametros.set('escenario', escenario);
  return parametros.toString();
}

/** Carga completa: totales, salud de servicios y actividad del período. */
export async function obtenerTablero(
  dias: number = 7,
  escenario?: string | null,
  signal?: AbortSignal,
): Promise<TableroAdministrador> {
  const datos = await pedir<TableroAdministrador>(
    `/administrador/tablero?${consulta(dias, escenario)}`,
    signal,
  );
  validarGlobal(datos);
  validarActividad(datos, dias);
  return datos;
}

/** Solo actividad: no recalcula totales ni comprueba servicios. */
export async function obtenerActividad(
  dias: number,
  escenario?: string | null,
  signal?: AbortSignal,
): Promise<ActividadTablero> {
  const datos = await pedir<ActividadTablero>(
    `/administrador/tablero/actividad?${consulta(dias, escenario)}`,
    signal,
  );
  validarActividad(datos, dias);
  return datos;
}
