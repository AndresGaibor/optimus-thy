import type { EstadoSeguimiento } from '../seguimientoTipos';

interface EntradaDisponibilidad {
  casoDisponible: boolean;
  errorCaso: string | null;
  cargandoImagenes: boolean;
  imagenesDesactualizadas: boolean;
  encoladoIncierto: boolean;
  estadoTrabajo: EstadoSeguimiento;
  analizando: string | null;
}

export function disponibilidadAnalisis(entrada: EntradaDisponibilidad) {
  const puedeAnalizar =
    entrada.casoDisponible &&
    entrada.errorCaso === null &&
    !entrada.cargandoImagenes &&
    !entrada.imagenesDesactualizadas &&
    !entrada.encoladoIncierto;
  const motivoNoAnalizar =
    !entrada.casoDisponible || entrada.errorCaso !== null
      ? 'El caso no está disponible para iniciar una inferencia.'
      : entrada.encoladoIncierto
        ? 'No se pudo confirmar si el servidor recibió la solicitud. No vuelvas a analizar hasta verificar los resultados del caso.'
        : entrada.estadoTrabajo === 'sin_confirmar'
          ? 'El estado de una inferencia no se pudo confirmar. Reintenta la consulta antes de iniciar otra.'
          : entrada.analizando !== null
            ? 'Hay una inferencia en curso. Podrás analizar otra ecografía cuando termine.'
            : entrada.cargandoImagenes
              ? 'Actualizando las ecografías; espera a que termine antes de analizar.'
              : entrada.imagenesDesactualizadas
                ? 'El listado de ecografías no está actualizado; actualízalo antes de analizar.'
                : null;
  return { puedeAnalizar, motivoNoAnalizar };
}
