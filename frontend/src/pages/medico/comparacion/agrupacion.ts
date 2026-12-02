import type { NoduloInferencia, ResultadoGuardado } from '../../../api/resultados';
import type { BadgeTone } from '../../../design-system';
import { clasificarResultado } from '../resultadosFormato';

/** Relación entre las salidas de las versiones de modelo que analizaron una misma imagen. */
export type Veredicto = 'coinciden' | 'difieren' | 'sin_comparacion' | 'no_verificable';

/** Filtro local de la pantalla; `todas` conserva también las imágenes sin comparación. */
export type FiltroVeredicto = 'todas' | 'difieren' | 'coinciden' | 'sin_comparacion';

/** Una ejecución concreta del modelo; nunca se deduplica por versión. */
export interface FilaModelo {
  id: string;
  modelo: { id: string; nombre: string; version: string };
  resultado: string;
  confianza: number | null;
  nodulos: NoduloInferencia[];
  creadoEn: string;
}

export interface GrupoImagen {
  /** Identidad local de la comparación: `casoId::imagenId`. */
  clave: string;
  imagenId: string;
  casoId: string;
  casoCodigo: string;
  pacienteCodigo: string;
  /** Fecha más reciente del grupo; una fecha inválida se conserva sin romper el orden. */
  creadoEn: string;
  filas: FilaModelo[];
  /** Versiones de modelo distintas; varias ejecuciones de una misma versión cuentan una vez. */
  versiones: number;
  veredicto: Veredicto;
  /** La misma imagen aparece en más de un caso y no se fusiona. */
  conflicto: boolean;
}

export interface ResumenComparacion {
  imagenes: number;
  comparables: number;
  coincidencias: number;
  discrepancias: number;
  sinComparacion: number;
  noVerificable: number;
}

export interface VeredictoInfo {
  texto: string;
  tono: BadgeTone;
  detalle: string;
}

export const VEREDICTOS: Record<Veredicto, VeredictoInfo> = {
  coinciden: {
    texto: 'Coinciden',
    tono: 'neutral',
    detalle: 'Las versiones consultadas asignan la misma clase a la imagen.',
  },
  difieren: {
    texto: 'Difieren',
    tono: 'warning',
    detalle: 'Las versiones consultadas asignan clases distintas a la misma imagen.',
  },
  sin_comparacion: {
    texto: 'Sin comparación',
    tono: 'neutral',
    detalle: 'Los resultados consultados pertenecen a una sola versión de modelo.',
  },
  no_verificable: {
    texto: 'No verificable',
    tono: 'neutral',
    detalle:
      'Alguna ejecución informa una clase desconocida o nula; el grupo queda fuera del cálculo de coincidencias y discrepancias.',
  },
};

const PESO: Record<Veredicto, number> = {
  difieren: 0,
  coinciden: 1,
  sin_comparacion: 2,
  no_verificable: 3,
};

const CLASES_VALIDAS = new Set(['benigno', 'maligno', 'sin_nodulo']);

/** Identidad local de una imagen dentro de su caso. */
export function claveDeGrupo(casoId: string, imagenId: string): string {
  return `${casoId}::${imagenId}`;
}

/** Versión de modelo que decide si dos ejecuciones comparan algo nuevo. */
export function claveVersion(modelo: FilaModelo['modelo']): string {
  return `${modelo.id}@${modelo.version}`;
}

/** Interpreta una fecha sin lanzar; `null` cuando no es válida. */
function tiempo(iso: string): number | null {
  const valor = Date.parse(iso);
  return Number.isFinite(valor) ? valor : null;
}

function compararFechas(a: string, b: string, direccion: 'asc' | 'desc'): number {
  const ta = tiempo(a);
  const tb = tiempo(b);
  if (ta !== null && tb !== null && ta !== tb) {
    return direccion === 'asc' ? ta - tb : tb - ta;
  }
  if (ta !== null) return -1;
  if (tb !== null) return 1;
  return 0;
}

function filaDeResultado(resultado: ResultadoGuardado): FilaModelo {
  return {
    id: resultado.id,
    modelo: resultado.modelo,
    resultado: resultado.resultado,
    confianza: resultado.confianza,
    nodulos: resultado.nodulos,
    creadoEn: resultado.creado_en,
  };
}

function veredictoDe(filas: FilaModelo[], versiones: number): Veredicto {
  if (versiones < 2) return 'sin_comparacion';

  const clases = filas.map((fila) => clasificarResultado(fila.resultado));
  const algunaInvalida = clases.some((clase) => !CLASES_VALIDAS.has(clase.codigo ?? ''));
  if (algunaInvalida) return 'no_verificable';

  const validas = new Set(
    clases
      .map((clase) => clase.codigo)
      .filter((codigo): codigo is string => codigo !== null && CLASES_VALIDAS.has(codigo)),
  );
  return validas.size === 1 ? 'coinciden' : 'difieren';
}

/**
 * Agrupa por `imagen_id` + `caso_id` (nunca fusiona imágenes compartidas), conserva cada ejecución
 * como fila independiente y decide el veredicto con las versiones y clases realmente informadas.
 */
export function agruparPorImagen(resultados: ResultadoGuardado[]): GrupoImagen[] {
  const porGrupo = new Map<string, ResultadoGuardado[]>();
  const casosPorImagen = new Map<string, Set<string>>();

  for (const resultado of resultados) {
    const clave = claveDeGrupo(resultado.caso_id, resultado.imagen_id);
    const lista = porGrupo.get(clave);
    if (lista) lista.push(resultado);
    else porGrupo.set(clave, [resultado]);

    const casos = casosPorImagen.get(resultado.imagen_id);
    if (casos) casos.add(resultado.caso_id);
    else casosPorImagen.set(resultado.imagen_id, new Set([resultado.caso_id]));
  }

  const grupos = [...porGrupo.entries()].map(([clave, items]) => {
    const filas = items
      .map(filaDeResultado)
      .sort((a, b) => compararFechas(a.creadoEn, b.creadoEn, 'asc') || a.id.localeCompare(b.id));
    const versiones = new Set(filas.map((fila) => claveVersion(fila.modelo))).size;
    const primera = items[0]!;
    const reciente =
      [...filas].reverse().find((fila) => tiempo(fila.creadoEn) !== null) ?? filas[0]!;
    const veredicto = veredictoDe(filas, versiones);

    return {
      clave,
      imagenId: primera.imagen_id,
      casoId: primera.caso_id,
      casoCodigo: primera.caso_codigo,
      pacienteCodigo: primera.paciente_codigo,
      creadoEn: reciente.creadoEn,
      filas,
      versiones,
      veredicto,
      conflicto: (casosPorImagen.get(primera.imagen_id)?.size ?? 0) > 1,
    };
  });

  return grupos.sort(
    (a, b) =>
      PESO[a.veredicto] - PESO[b.veredicto] ||
      compararFechas(a.creadoEn, b.creadoEn, 'desc') ||
      a.clave.localeCompare(b.clave),
  );
}

export function resumirComparacion(grupos: GrupoImagen[]): ResumenComparacion {
  let coincidencias = 0;
  let discrepancias = 0;
  let sinComparacion = 0;
  let noVerificable = 0;

  for (const grupo of grupos) {
    if (grupo.veredicto === 'coinciden') coincidencias += 1;
    else if (grupo.veredicto === 'difieren') discrepancias += 1;
    else if (grupo.veredicto === 'sin_comparacion') sinComparacion += 1;
    else noVerificable += 1;
  }

  return {
    imagenes: grupos.length,
    comparables: coincidencias + discrepancias,
    coincidencias,
    discrepancias,
    sinComparacion,
    noVerificable,
  };
}

export function filtrarGrupos(grupos: GrupoImagen[], filtro: FiltroVeredicto): GrupoImagen[] {
  return filtro === 'todas' ? grupos : grupos.filter((grupo) => grupo.veredicto === filtro);
}
