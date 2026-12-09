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
}

/** El contrato de trabajos no devuelve ID de inferencia: no se presume correlación. */
export function contextoDelResultado({
  resultado,
  historial,
  ultimoIntento,
  seleccionadaId,
  estadoSeleccion,
  preparando,
}: Entrada): { resultadoPrevio: boolean; contextoResultado: string | undefined } {
  const intento = ultimoIntento?.imagenId === seleccionadaId ? ultimoIntento : null;
  const conocidoAntes =
    resultado !== null && intento?.resultadosPrevios.includes(resultado.id) === true;
  const resultadoPrevio =
    resultado !== null && (resultado.id !== historial[0]?.id || conocidoAntes);
  let contextoResultado: string | undefined;
  if (resultadoPrevio) {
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
  } else if (resultado && intento && (estadoSeleccion !== null || preparando)) {
    contextoResultado = 'No se puede confirmar que este resultado corresponda al nuevo trabajo.';
  }
  return { resultadoPrevio, contextoResultado };
}
