export type CodigoCoherencia =
  | 'resultado_desconocido'
  | 'confianza_invalida'
  | 'sin_nodulo_con_nodulos'
  | 'sin_detalle_nodulos'
  | 'imagen_id_ausente'
  | 'dimensiones_invalidas'
  | 'indice_invalido'
  | 'clase_nodulo_ausente'
  | 'probabilidad_ausente'
  | 'probabilidad_fuera_rango'
  | 'probabilidad_suma'
  | 'clase_probabilidad_contradictoria'
  | 'geometria_incompleta'
  | 'geometria_fuera_marco'
  | 'agregado_global_incompatible';

export interface CoherenciaIssue {
  codigo: CodigoCoherencia;
  mensaje: string;
  indice?: number;
}

export interface ResultadoCoherencia {
  ok: boolean;
  issues: CoherenciaIssue[];
}
