import type { Inferencia } from '../../../api/resultados';
import type { ImagenCaso } from '../../../api/imagenes';
import type { EstadoSeguimiento } from '../seguimientoTipos';

/** Estado visible del análisis de la ecografía elegida. */
export type ClaveEstadoClinico =
  | 'sin_ecografia'
  | 'sin_analizar'
  | 'enviando'
  | 'en_cola'
  | 'procesando'
  | 'completado'
  | 'error'
  | 'consulta_fallida';

export interface EstadoClinico {
  clave: ClaveEstadoClinico;
  titulo: string;
  tono: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  /** Explicación breve; no inventa porcentajes ni etapas. */
  detalle: string;
  /** Una inferencia previa permite volver a analizar como acción secundaria. */
  hayResultado: boolean;
}

interface EntradaEstadoClinico {
  imagen: ImagenCaso | null;
  preparando: boolean;
  estadoTrabajo: EstadoSeguimiento;
  resultado: Inferencia | null;
  errorConsulta: string | null;
}

/**
 * Deriva el estado real de la ecografía seleccionada.
 *
 * La existencia de un resultado previo no completa un análisis nuevo: el estado
 * del trabajo manda mientras haya uno activo o fallido.
 */
export function estadoClinico({
  imagen,
  preparando,
  estadoTrabajo,
  resultado,
  errorConsulta,
}: EntradaEstadoClinico): EstadoClinico {
  const hayResultado = resultado !== null;
  if (imagen === null) {
    return {
      clave: 'sin_ecografia',
      titulo: 'Sin ecografía seleccionada',
      tono: 'neutral',
      detalle: 'Elige una ecografía de la franja para preparar el análisis.',
      hayResultado,
    };
  }
  if (preparando) {
    return {
      clave: 'enviando',
      titulo: 'Enviando solicitud…',
      tono: 'info',
      detalle: 'Espera la confirmación del servidor; no se enviará dos veces.',
      hayResultado,
    };
  }
  if (estadoTrabajo === 'pendiente') {
    return {
      clave: 'en_cola',
      titulo: 'Análisis en espera',
      tono: 'info',
      detalle: 'La solicitud está en cola. El resultado aparecerá en este panel al completarse.',
      hayResultado,
    };
  }
  if (estadoTrabajo === 'en_proceso') {
    return {
      clave: 'procesando',
      titulo: 'Análisis en curso',
      tono: 'info',
      detalle: 'El servicio de IA está analizando la ecografía. No hay porcentaje disponible.',
      hayResultado,
    };
  }
  if (estadoTrabajo === 'sin_confirmar') {
    return {
      clave: 'consulta_fallida',
      titulo: 'No se pudo comprobar el estado del análisis',
      tono: 'warning',
      detalle:
        'La consulta falló; el trabajo puede seguir en el servidor. Reintenta la consulta antes de iniciar otro.',
      hayResultado,
    };
  }
  if (estadoTrabajo === 'error') {
    return {
      clave: 'error',
      titulo: 'El nuevo análisis no se completó',
      tono: 'danger',
      detalle: errorConsulta ?? 'Revisa el estado del servicio de IA e inténtalo de nuevo.',
      hayResultado,
    };
  }
  if (hayResultado || estadoTrabajo === 'completado') {
    return {
      clave: 'completado',
      titulo: 'Análisis completado',
      tono: 'success',
      detalle: 'Revisa el resultado y registra tu conclusión médica.',
      hayResultado: true,
    };
  }
  return {
    clave: 'sin_analizar',
    titulo: 'Esta ecografía aún no tiene análisis de IA',
    tono: 'neutral',
    detalle: 'Esta ecografía aún no tiene análisis de IA',
    hayResultado: false,
  };
}
