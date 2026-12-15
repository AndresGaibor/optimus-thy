/** Etiquetas nominales de acciones para rankings y tablas del tablero. */
import { ACCIONES_NOMINALES } from './etiquetas-acciones';
import { MODULOS, type EtiquetaEvento } from './etiquetas-evento';

/** Forma nominal de las combinaciones cuyo recurso depende del módulo. */
const NOMINALES_COMPLETAS: Record<string, string> = {
  'FILES.IMAGE_READ': 'Consulta de imágenes',
  'FILES.DOCUMENT_READ': 'Consulta de documentos',
  'PATIENTS.RECORD_READ': 'Consulta de fichas de pacientes',
  'CLINICAL.RECORD_READ': 'Consulta de fichas clínicas',
  'ADMIN.RECORD_READ': 'Consulta de registros administrativos',
  'RESEARCH.RECORD_READ': 'Consulta de registros de investigación',
  'RESEARCH.DATASET_READ': 'Consulta de conjuntos de datos',
};

/**
 * Etiqueta nominal para rankings; un código desconocido se anuncia como no reconocido y
 * conserva su código, sin colapsarse con otros.
 */
export function etiquetaNominal(codigo: string): EtiquetaEvento {
  const [modulo = '', ...resto] = codigo.split('.');
  const accion = resto.join('.') || modulo;
  return {
    titulo: NOMINALES_COMPLETAS[codigo] ?? ACCIONES_NOMINALES[accion] ?? 'Acción no reconocida',
    codigo,
    modulo: MODULOS[modulo] ?? null,
  };
}
