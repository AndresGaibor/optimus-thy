import { API_URL, client } from './client';

export interface Artefactos {
  mascara_url: string | null;
  mgac_url: string | null;
  xml_url: string | null;
  superposicion_url: string | null;
}

export interface NoduloInferencia {
  indice: number;
  clase: string | null;
  confianza: number | null;
  probabilidad_benigno: number | null;
  probabilidad_maligno: number | null;
  caja: { x: number | null; y: number | null; w: number | null; h: number | null };
  region_analizada: Record<string, number> | null;
  pixeles_mascara: number | null;
  artefactos: Artefactos;
}

export interface Inferencia {
  id: string;
  imagen_id: string;
  modelo: { id: string; nombre: string; version: string };
  resultado: string;
  confianza: number | null;
  revisada: boolean;
  tiempo_ms: number | null;
  ancho: number | null;
  alto: number | null;
  version_contrato: string | null;
  huella_modelos: string | null;
  umbrales: Record<string, number> | null;
  creado_en: string;
  nodulos: NoduloInferencia[];
}

interface ListaInferencias {
  total: number;
  items: Inferencia[];
}

export async function listarResultados(casoId: string): Promise<Inferencia[]> {
  const { data, error } = await client.GET('/casos/{caso_id}/inferencias', {
    params: { path: { caso_id: casoId } },
  });
  if (error || !data) throw new Error('No se pudieron cargar los resultados.');
  return (data as unknown as ListaInferencias).items;
}

export interface ResultadoGuardado extends Inferencia {
  caso_id: string;
  caso_codigo: string;
  paciente_codigo: string;
}

export interface FiltrosResultados {
  paciente?: string;
  desde?: string;
  hasta?: string;
  clase?: string;
  revision?: 'pendiente' | 'revisada';
  orden?: 'creado_en' | 'resultado' | 'revisada' | 'paciente';
  direccion?: 'asc' | 'desc';
  limite?: number;
  desplazamiento?: number;
}

/** Los días enviados son civiles en America/Guayaquil; «hasta» es inclusivo por contrato. */
export async function listarResultadosGuardados(
  filtros: FiltrosResultados = {},
): Promise<{ total: number; items: ResultadoGuardado[] }> {
  const query: Record<string, string | number> = {};
  for (const clave of ['paciente', 'desde', 'hasta', 'clase', 'revision'] as const) {
    const valor = filtros[clave];
    if (valor) query[clave] = valor;
  }
  if (filtros.orden) query.orden = filtros.orden;
  if (filtros.direccion) query.direccion = filtros.direccion;
  if (typeof filtros.limite === 'number') query.limite = filtros.limite;
  if (typeof filtros.desplazamiento === 'number') query.desplazamiento = filtros.desplazamiento;

  const { data, error } = await client.GET('/resultados', {
    params: { query: query as never },
  });
  if (error || !data) throw new Error('No se pudieron cargar los resultados.');
  return data as unknown as { total: number; items: ResultadoGuardado[] };
}

export type MotivoErrorDescarga =
  'red' | 'sesion' | 'permiso' | 'no_encontrado' | 'sin_analisis' | 'servidor' | 'respuesta';

/** Error tipificado de descarga de informe; no incluye detalles internos del servidor. */
export class ErrorDescargaInforme extends Error {
  constructor(
    readonly motivo: MotivoErrorDescarga,
    readonly status?: number,
  ) {
    super('No se pudo descargar el informe PDF.');
    this.name = 'ErrorDescargaInforme';
  }
}

function nombreSeguro(disposicion: string, respaldo: string): string {
  const candidato = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? respaldo;
  const limpio = candidato.replace(/[\\/:*?"<>|]+/g, '_').trim();
  if (!limpio || limpio === '.' || limpio === '..') return respaldo;
  return limpio.toLowerCase().endsWith('.pdf') ? limpio : `${limpio}.pdf`;
}

async function solicitarPdf(url: string): Promise<{ contenido: Blob; nombre: string }> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, { credentials: 'include' });
  } catch {
    throw new ErrorDescargaInforme('red');
  }
  if (!respuesta.ok) {
    if (respuesta.status === 401) throw new ErrorDescargaInforme('sesion', 401);
    if (respuesta.status === 403) throw new ErrorDescargaInforme('permiso', 403);
    if (respuesta.status === 404) throw new ErrorDescargaInforme('no_encontrado', 404);
    if (respuesta.status === 409) throw new ErrorDescargaInforme('sin_analisis', 409);
    if (respuesta.status >= 500) throw new ErrorDescargaInforme('servidor', respuesta.status);
    throw new ErrorDescargaInforme('respuesta', respuesta.status);
  }
  const tipo = (respuesta.headers.get('content-type') ?? '').toLowerCase();
  if (!tipo.startsWith('application/pdf')) throw new ErrorDescargaInforme('respuesta');
  const contenido = await respuesta.blob();
  if (contenido.size === 0) throw new ErrorDescargaInforme('respuesta');
  const disposicion = respuesta.headers.get('content-disposition') ?? '';
  return {
    contenido,
    nombre: nombreSeguro(disposicion, 'informe.pdf'),
  };
}

/** Descarga el PDF individual de la inferencia con la sesión ya abierta (HU-080). */
export async function descargarReporte(
  casoId: string,
  inferenciaId: string,
): Promise<{ contenido: Blob; nombre: string }> {
  return solicitarPdf(
    `${API_URL}/casos/${encodeURIComponent(casoId)}/inferencias/${encodeURIComponent(inferenciaId)}/reporte.pdf`,
  );
}

/** Descarga el PDF consolidado del caso, sin imágenes, con cada análisis. */
export async function descargarReporteConsolidado(
  casoId: string,
): Promise<{ contenido: Blob; nombre: string }> {
  return solicitarPdf(`${API_URL}/casos/${encodeURIComponent(casoId)}/reporte.pdf`);
}
