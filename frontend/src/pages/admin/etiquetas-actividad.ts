import type { BadgeTone } from '../../design-system';

export interface EtiquetaActividad {
  etiqueta: string;
  tono: BadgeTone;
}

/** Tipo de actividad del evento, para leer la fila sin interpretar el código. */
const ACTIVIDADES: { etiqueta: string; tono: BadgeTone; acciones: readonly string[] }[] = [
  {
    etiqueta: 'Consulta',
    tono: 'info',
    acciones: [
      'PATIENT_READ',
      'PATIENT_IDENTITY_SEARCH',
      'RECORD_READ',
      'DOCUMENT_READ',
      'IMAGE_READ',
      'INFERENCE_READ',
      'DATASET_READ',
      'AUDIT_READ',
      'RIGHTS_REQUEST_READ',
    ],
  },
  {
    etiqueta: 'Creación',
    tono: 'success',
    acciones: [
      'PATIENT_CREATE',
      'CASE_CREATE',
      'CONSENT_CREATE',
      'DOCUMENT_UPLOAD',
      'IMAGE_UPLOAD',
      'USER_CREATE',
      'INSTITUTION_CREATE',
      'DATASET_CREATE',
      'RIGHTS_REQUEST_CREATE',
      'PASSWORD_RESET',
    ],
  },
  {
    etiqueta: 'Modificación',
    tono: 'warning',
    acciones: [
      'PATIENT_UPDATE',
      'PATIENT_UNARCHIVE',
      'RECORD_UPDATE',
      'RECORD_CLOSE',
      'RECORD_REOPEN',
      'USER_UPDATE',
      'USER_ROLE_CHANGE',
      'INSTITUTION_UPDATE',
      'PERMISSION_CHANGE',
      'SETTINGS_CHANGE',
      'RIGHTS_REQUEST_UPDATE',
      'INFERENCE_DECISION',
      'PASSWORD_CHANGE',
    ],
  },
  {
    etiqueta: 'Baja',
    tono: 'danger',
    acciones: ['PATIENT_ARCHIVE', 'CONSENT_REVOKE'],
  },
  {
    etiqueta: 'Exportación',
    tono: 'attention',
    acciones: ['EXPORT', 'DATASET_EXPORT', 'REPORT_DOWNLOAD'],
  },
  {
    etiqueta: 'Sesión',
    tono: 'neutral',
    acciones: [
      'SESSION_START',
      'SESSION_END',
      'LOGIN_FAILED',
      'ROLE_SWITCH',
      'AUTH_2FA_ENABLED',
      'AUTH_2FA_DISABLED',
      'AUTH_2FA_FAILED',
    ],
  },
  {
    etiqueta: 'Acceso denegado',
    tono: 'danger',
    acciones: ['ACCESS_DENIED'],
  },
  {
    etiqueta: 'Proceso',
    tono: 'ai',
    acciones: ['INFERENCE_REQUEST', 'PII_REVEAL'],
  },
];

/** Categoría del evento; un código desconocido se agrupa como «Otro». */
export function actividadEvento(codigo: string): EtiquetaActividad {
  const accion = codigo.split('.').pop() ?? codigo;
  const actividad = ACTIVIDADES.find((categoria) => categoria.acciones.includes(accion));
  return actividad
    ? { etiqueta: actividad.etiqueta, tono: actividad.tono }
    : { etiqueta: 'Otro', tono: 'neutral' };
}

/**
 * Nombre de la cantidad de recursos que acompaña a la acción.
 * Se muestra una sola vez en el detalle para no repetir el mismo dato.
 */
export function etiquetaCantidadRecursos(codigo: string): string {
  const actividad = actividadEvento(codigo).etiqueta;
  if (actividad === 'Consulta') return 'Recursos consultados';
  if (actividad === 'Exportación') return 'Registros exportados';
  return 'Registros afectados';
}
