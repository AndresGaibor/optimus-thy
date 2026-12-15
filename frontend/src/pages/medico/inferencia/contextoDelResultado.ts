import type { Inferencia } from '../../../api/resultados';
import { seguimientoActivo, type EstadoSeguimiento } from '../seguimientoTipos';

export interface IntentoAnalisis {
  imagenId: string;
  resultadosPrevios: string[];
}

interface Entrada {
  resultado: Inferencia | null;
  historial: Inferencia[];
  ultimoIntento: IntentoAnalisis | null;
  seleccionadaId: string | null;
  estadoSeleccion: EstadoSeguimiento;
  preparando: boolean;
  trabajoInferenciaId?: string | null;
}

/** Confirmación estricta por inferencia_id persistido; nunca se presume por posición o fecha. */
export function contextoDelResultado({
  resultado,
  historial,
  ultimoIntento,
  seleccionadaId,
  estadoSeleccion,
  preparando,
  trabajoInferenciaId = null,
}: Entrada): {
  resultadoPrevio: boolean;
  resultadoVerificado: boolean;
  contextoResultado: string | undefined;
} {
  const intento = ultimoIntento?.imagenId === seleccionadaId ? ultimoIntento : null;
  const conocidoAntes =
    resultado !== null && intento?.resultadosPrevios.includes(resultado.id) === true;
  const resultadoVerificado =
    resultado !== null &&
    estadoSeleccion === 'completado' &&
    trabajoInferenciaId !== null &&
    !conocidoAntes &&
    resultado.id === trabajoInferenciaId &&
    resultado.imagen_id === seleccionadaId;
  const inferenciaEsperadaCargada =
    trabajoInferenciaId !== null &&
    historial.some((fila) => fila.id === trabajoInferenciaId && fila.imagen_id === seleccionadaId);
  const resultadoPrevio =
    resultado !== null &&
    !resultadoVerificado &&
    (resultado.id !== historial[0]?.id || conocidoAntes || estadoSeleccion === 'completado');
  let contextoResultado: string | undefined;
  if (estadoSeleccion === 'completado' && trabajoInferenciaId === null) {
    contextoResultado = 'No se pudo confirmar qué resultado corresponde a este trabajo.';
  } else if (
    estadoSeleccion === 'completado' &&
    trabajoInferenciaId !== null &&
    !inferenciaEsperadaCargada
  ) {
    contextoResultado = 'Análisis terminado; resultado pendiente de cargar';
  } else if (resultadoPrevio) {
    if (intento && (preparando || seguimientoActivo(estadoSeleccion))) {
      contextoResultado =
        'El nuevo análisis aún no ha terminado. Se muestra un resultado anterior.';
    } else if (intento && estadoSeleccion === 'error') {
      contextoResultado =
        'El nuevo análisis falló. Este resultado pertenece a un análisis anterior.';
    } else if (intento && estadoSeleccion === 'completado' && conocidoAntes) {
      contextoResultado =
        'El trabajo terminó, pero este resultado ya existía antes de la solicitud.';
    } else {
      contextoResultado = 'Se está consultando un análisis anterior de esta ecografía.';
    }
  } else if (
    !resultadoVerificado &&
    resultado &&
    intento &&
    (estadoSeleccion !== null || preparando)
  ) {
    contextoResultado = 'No se puede confirmar que este resultado corresponda al nuevo trabajo.';
  }
  return { resultadoPrevio, resultadoVerificado, contextoResultado };
}
