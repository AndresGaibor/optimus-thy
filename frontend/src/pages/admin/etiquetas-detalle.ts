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
  from_status: 'Estado anterior',
  to_status: 'Estado nuevo',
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
