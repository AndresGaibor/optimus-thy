/** Nombre legible de cada metadato técnico de la bitácora. */
const CAMPOS: Record<string, string> = {
  model_name: 'Modelo',
  model_version: 'Versión del modelo',
  result_label: 'Resultado',
  confidence: 'Confianza',
  reason_code: 'Motivo',
  resource_count: 'Recursos',
  report_kind: 'Tipo de reporte',
  report_sha256: 'SHA-256 del reporte',
  content_sha256: 'SHA-256 del contenido',
  attempt_count: 'Intentos',
  file_kind: 'Tipo de archivo',
  changed_fields: 'Campos modificados',
  created_fields: 'Campos creados',
  added_codes: 'Permisos agregados',
  removed_codes: 'Permisos retirados',
  ficha_version_id: 'Versión de ficha',
  resource_ids: 'Identificadores de recursos',
  nombres: 'Nombres',
  apellidos: 'Apellidos',
  documento: 'Documento',
  fecha_nacimiento: 'Fecha de nacimiento',
  tsh: 'TSH',
  tsh_unidad: 'Unidad de TSH',
  tsh_fecha: 'Fecha de TSH',
  t3: 'T3',
  t3_unidad: 'Unidad de T3',
  t3_fecha: 'Fecha de T3',
  t4: 'T4',
  t4_unidad: 'Unidad de T4',
  t4_fecha: 'Fecha de T4',
  tamano_nodulo_mm: 'Tamaño del nódulo (mm)',
  lateralidad: 'Lateralidad',
  tirads: 'TI-RADS',
  bethesda: 'Bethesda',
  cie10: 'CIE-10',
  tipo_diagnostico: 'Tipo de diagnóstico',
  tipo_consulta: 'Tipo de consulta',
  cerrada_en: 'Fecha de cierre',
  cerrada_por_id: 'Cerrada por',
  from_status: 'Estado anterior',
  to_status: 'Estado nuevo',
  from_code: 'Valores anteriores',
  to_code: 'Valores nuevos',
  role_code: 'Rol',
  permission_code: 'Permiso',
  decision_code: 'Decisión',
  setting_key: 'Ajuste',
  error_code: 'Código de error',
  format: 'Formato',
  request_type: 'Tipo de solicitud',
  deadline_days: 'Plazo (días)',
  motivo: 'Motivo',
  destino: 'Destino',
};

/** Nombre legible de un metadato; si no está en el catálogo, la clave tal cual. */
export function nombreCampo(clave: string): string {
  return CAMPOS[clave] ?? clave;
}

/** Lista de campos modificados separada por `.`, `+` o `,`, ya traducida. */
export function nombresCampos(valor: string): string {
  return valor.split(/[.+,]/).filter(Boolean).map(nombreCampo).join(', ');
}
