/**
 * Traducciones legibles de los códigos de auditoría.
 *
 * El código almacenado tiene la forma `MODULO.ACCION`; se traduce la acción y el
 * módulo por separado para no inventar combinaciones que el backend no genera.
 * Un código desconocido se muestra tal cual.
 */
const ACCIONES: Record<string, string> = {
  SESSION_START: 'Sesión iniciada',
  SESSION_END: 'Sesión cerrada',
  LOGIN_FAILED: 'Intento de inicio de sesión fallido',
  ROLE_SWITCH: 'Cambió de rol activo',
  PATIENT_READ: 'Consultó pacientes',
  PATIENT_CREATE: 'Registró un paciente',
  PATIENT_ARCHIVE: 'Archivó un paciente',
  PATIENT_UNARCHIVE: 'Reactivó un paciente',
  RECORD_READ: 'Consultó una ficha clínica',
  CASE_CREATE: 'Creó un caso',
  CONSENT_CREATE: 'Registró un consentimiento',
  CONSENT_REVOKE: 'Revocó un consentimiento',
  DOCUMENT_READ: 'Consultó un documento',
  DOCUMENT_UPLOAD: 'Cargó un documento',
  IMAGE_READ: 'Consultó una imagen',
  IMAGE_UPLOAD: 'Cargó una imagen',
  INFERENCE_REQUEST: 'Solicitó una inferencia',
  INFERENCE_READ: 'Consultó una inferencia',
  REPORT_DOWNLOAD: 'Descargó un reporte',
  EXPORT: 'Exportó datos',
  USER_CREATE: 'Creó un usuario',
  USER_UPDATE: 'Modificó un usuario',
  USER_ROLE_CHANGE: 'Cambió los roles de un usuario',
  INSTITUTION_CREATE: 'Creó una institución',
  INSTITUTION_UPDATE: 'Modificó una institución',
  PERMISSION_CHANGE: 'Cambió los permisos de un rol',
  SETTINGS_CHANGE: 'Cambió los ajustes',
  ACCESS_DENIED: 'Acceso denegado',
  PII_REVEAL: 'Mostró datos personales',
  AUDIT_READ: 'Consultó la bitácora',
};

const MODULOS: Record<string, string> = {
  AUTH: 'Autenticación',
  PATIENTS: 'Pacientes',
  CLINICAL: 'Ficha clínica',
  FILES: 'Archivos',
  INFERENCE: 'Inferencia',
  ADMIN: 'Administración',
  AUDIT: 'Auditoría',
  EXPORT: 'Exportación',
};

export interface EtiquetaEvento {
  /** Texto comprensible; si el código es desconocido, el propio código. */
  titulo: string;
  /** Código original, siempre disponible. */
  codigo: string;
  /** Nombre del módulo cuando se reconoce. */
  modulo: string | null;
}

export function etiquetaEvento(codigo: string): EtiquetaEvento {
  const [modulo = '', ...resto] = codigo.split('.');
  const accion = resto.join('.') || modulo;
  const titulo = ACCIONES[accion];
  return {
    titulo: titulo ?? codigo,
    codigo,
    modulo: MODULOS[modulo] ?? null,
  };
}

export interface GrupoEvento {
  titulo: string;
  opciones: { accion: string; titulo: string }[];
}

/** Acciones de la bitácora agrupadas para el selector de eventos. */
const CATEGORIAS: { titulo: string; acciones: string[] }[] = [
  {
    titulo: 'Sesión',
    acciones: ['SESSION_START', 'SESSION_END', 'LOGIN_FAILED', 'ROLE_SWITCH', 'ACCESS_DENIED'],
  },
  {
    titulo: 'Pacientes y casos',
    acciones: [
      'PATIENT_READ',
      'PATIENT_CREATE',
      'PATIENT_ARCHIVE',
      'PATIENT_UNARCHIVE',
      'RECORD_READ',
      'CASE_CREATE',
      'CONSENT_CREATE',
      'CONSENT_REVOKE',
    ],
  },
  {
    titulo: 'Documentos e imágenes',
    acciones: [
      'DOCUMENT_READ',
      'DOCUMENT_UPLOAD',
      'IMAGE_READ',
      'IMAGE_UPLOAD',
      'REPORT_DOWNLOAD',
      'EXPORT',
    ],
  },
  { titulo: 'Inferencias', acciones: ['INFERENCE_REQUEST', 'INFERENCE_READ'] },
  {
    titulo: 'Usuarios y roles',
    acciones: [
      'USER_CREATE',
      'USER_UPDATE',
      'USER_ROLE_CHANGE',
      'INSTITUTION_CREATE',
      'INSTITUTION_UPDATE',
      'PERMISSION_CHANGE',
      'PII_REVEAL',
    ],
  },
  { titulo: 'Sistema', acciones: ['SETTINGS_CHANGE', 'AUDIT_READ'] },
];

export const GRUPOS_EVENTO: GrupoEvento[] = CATEGORIAS.map((categoria) => ({
  titulo: categoria.titulo,
  opciones: categoria.acciones
    .filter((accion) => accion in ACCIONES)
    .map((accion) => ({ accion, titulo: ACCIONES[accion] ?? accion }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')),
})).filter((grupo) => grupo.opciones.length > 0);

const CAMPOS: Record<string, string> = {
  role_code: 'Rol',
  resource_count: 'Recursos',
  motivo: 'Motivo',
  destino: 'Destino',
};

/** Nombre legible de un metadato; si no está en el catálogo, la clave tal cual. */
export function nombreCampo(clave: string): string {
  return CAMPOS[clave] ?? clave;
}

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
  RIGHTS_REQUEST: 'Solicitud de derechos',
};

/** Nombre legible del tipo de recurso; uno desconocido se muestra tal cual. */
export function etiquetaRecurso(entidad: string): string {
  return RECURSOS[entidad] ?? entidad;
}
