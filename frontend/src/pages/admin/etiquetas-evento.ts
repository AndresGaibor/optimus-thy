/**
 * Traducciones legibles de los códigos de auditoría.
 *
 * El código almacenado tiene la forma `MODULO.ACCION`; se traduce la acción y el
 * módulo por separado para no inventar combinaciones que el backend no genera.
 * Un código desconocido se anuncia como acción no reconocida; el código original
 * queda disponible en los detalles técnicos.
 */
import { ACCIONES_AUDITORIA } from './etiquetas-acciones';

/**
 * El mismo nombre de acción puede significar recursos distintos según el módulo.
 * Estas entradas tienen prioridad sobre la traducción por sufijo.
 */
const ETIQUETAS_COMPLETAS: Record<string, string> = {
  'FILES.IMAGE_READ': 'Consultó una imagen',
  'FILES.DOCUMENT_READ': 'Consultó un documento',
  'PATIENTS.RECORD_READ': 'Consultó una ficha de paciente',
  'CLINICAL.RECORD_READ': 'Consultó una ficha clínica',
  'ADMIN.RECORD_READ': 'Consultó un registro administrativo',
  'RESEARCH.RECORD_READ': 'Consultó un registro de investigación',
  'RESEARCH.DATASET_READ': 'Consultó un conjunto de datos',
};

export const MODULOS: Record<string, string> = {
  AUTH: 'Autenticación',
  PATIENTS: 'Pacientes',
  CLINICAL: 'Ficha clínica',
  FILES: 'Archivos',
  INFERENCE: 'Inferencia',
  ADMIN: 'Administración',
  AUDIT: 'Auditoría',
  EXPORT: 'Exportación',
  RESEARCH: 'Investigación',
};

export function nombreModulo(codigo: string | null): string {
  if (!codigo) return 'Otros';
  return MODULOS[codigo] ?? codigo;
}

export interface EtiquetaModulo {
  /** Nombre en español, o un texto seguro si el código no se reconoce. */
  titulo: string;
  codigo: string;
  conocido: boolean;
}

/** Etiqueta de un módulo sin perder el código: los desconocidos no se mezclan ni se ocultan. */
export function etiquetaModulo(codigo: string): EtiquetaModulo {
  const titulo = MODULOS[codigo];
  return titulo
    ? { titulo, codigo, conocido: true }
    : { titulo: 'Módulo no reconocido', codigo, conocido: false };
}

export interface EtiquetaEvento {
  /** Texto comprensible; si el código es desconocido, se anuncia como no reconocida. */
  titulo: string;
  /** Código original, siempre disponible. */
  codigo: string;
  /** Nombre del módulo cuando se reconoce. */
  modulo: string | null;
}

export function etiquetaEvento(codigo: string): EtiquetaEvento {
  const [modulo = '', ...resto] = codigo.split('.');
  const accion = resto.join('.') || modulo;
  const titulo = ETIQUETAS_COMPLETAS[codigo] ?? ACCIONES_AUDITORIA[accion];
  return {
    titulo: titulo ?? 'Acción no reconocida',
    codigo,
    modulo: MODULOS[modulo] ?? null,
  };
}

export interface GrupoEvento {
  titulo: string;
  opciones: { accion: string; titulo: string }[];
}

/** Acciones conocidas de la bitácora, con su código completo. */
const CATEGORIAS: { titulo: string; codigos: string[] }[] = [
  {
    titulo: 'Sesión',
    codigos: [
      'AUTH.SESSION_START',
      'AUTH.SESSION_END',
      'AUTH.LOGIN_FAILED',
      'AUTH.ROLE_SWITCH',
      'AUTH.AUTH_2FA_ENABLED',
      'AUTH.AUTH_2FA_DISABLED',
      'AUTH.AUTH_2FA_FAILED',
      'AUTH.PASSWORD_RESET',
      'AUTH.PASSWORD_CHANGE',
      'AUTH.ACCESS_DENIED',
    ],
  },
  {
    titulo: 'Pacientes y casos',
    codigos: [
      'PATIENTS.PATIENT_READ',
      'PATIENTS.PATIENT_IDENTITY_SEARCH',
      'PATIENTS.PATIENT_CREATE',
      'PATIENTS.PATIENT_UPDATE',
      'PATIENTS.PATIENT_ARCHIVE',
      'PATIENTS.PATIENT_UNARCHIVE',
      'PATIENTS.RECORD_READ',
      'PATIENTS.CASE_CREATE',
      'PATIENTS.CONSENT_CREATE',
      'PATIENTS.CONSENT_REVOKE',
      'PATIENTS.PII_REVEAL',
      'CLINICAL.RECORD_READ',
      'CLINICAL.RECORD_UPDATE',
      'CLINICAL.RECORD_CLOSE',
      'CLINICAL.RECORD_REOPEN',
    ],
  },
  {
    titulo: 'Documentos e imágenes',
    codigos: [
      'FILES.DOCUMENT_READ',
      'FILES.DOCUMENT_UPLOAD',
      'FILES.IMAGE_READ',
      'FILES.IMAGE_UPLOAD',
      'FILES.REPORT_DOWNLOAD',
      'EXPORT.EXPORT',
    ],
  },
  {
    titulo: 'Inferencias',
    codigos: [
      'INFERENCE.INFERENCE_REQUEST',
      'INFERENCE.INFERENCE_READ',
      'INFERENCE.INFERENCE_DECISION',
    ],
  },
  {
    titulo: 'Usuarios y roles',
    codigos: [
      'ADMIN.USER_CREATE',
      'ADMIN.USER_UPDATE',
      'ADMIN.USER_ROLE_CHANGE',
      'ADMIN.INSTITUTION_CREATE',
      'ADMIN.INSTITUTION_UPDATE',
      'ADMIN.PERMISSION_CHANGE',
      'ADMIN.SETTINGS_CHANGE',
      'ADMIN.RECORD_READ',
      'ADMIN.RIGHTS_REQUEST_READ',
      'ADMIN.RIGHTS_REQUEST_CREATE',
      'ADMIN.RIGHTS_REQUEST_UPDATE',
    ],
  },
  {
    titulo: 'Investigación',
    codigos: [
      'RESEARCH.DATASET_CREATE',
      'RESEARCH.DATASET_READ',
      'RESEARCH.DATASET_EXPORT',
      'RESEARCH.RECORD_READ',
      'RESEARCH.INFERENCE_READ',
    ],
  },
  { titulo: 'Sistema', codigos: ['AUDIT.AUDIT_READ', 'AUDIT.ACCESS_DENIED'] },
];

const ACCIONES_AMBIGUAS: Record<string, true> = {
  RECORD_READ: true,
  RECORD_UPDATE: true,
  RECORD_CLOSE: true,
  RECORD_REOPEN: true,
};

function tituloOpcion(codigo: string): string {
  const etiqueta = etiquetaEvento(codigo);
  const accion = codigo.split('.').slice(1).join('.');
  return ACCIONES_AMBIGUAS[accion] && etiqueta.modulo && !ETIQUETAS_COMPLETAS[codigo]
    ? `${etiqueta.titulo} · ${etiqueta.modulo}`
    : etiqueta.titulo;
}

export const GRUPOS_EVENTO: GrupoEvento[] = CATEGORIAS.map((categoria) => ({
  titulo: categoria.titulo,
  opciones: categoria.codigos
    .map((codigo) => ({ accion: codigo, titulo: tituloOpcion(codigo) }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')),
})).filter((grupo) => grupo.opciones.length > 0);

const RECURSOS: Record<string, string> = {
  PATIENT: 'Paciente',
  CASE: 'Caso',
  RECORD: 'Ficha clínica',
  DOCUMENT: 'Documento',
  IMAGE: 'Ecografía',
  INFERENCE: 'Inferencia',
  CONSENT: 'Consentimiento',
  USER: 'Usuario',
  ROLE: 'Rol',
  SYSTEM: 'Sistema',
  DATASET: 'Dataset',
  REPORT: 'Reporte',
  AUDIT: 'Bitácora',
  AUTH: 'Sesión',
  INSTITUTION: 'Institución',
  RIGHTS_REQUEST: 'Solicitud de derechos',
};

/** Nombre legible del tipo de recurso; uno desconocido se muestra tal cual. */
export function etiquetaRecurso(entidad: string): string {
  return RECURSOS[entidad] ?? entidad;
}
