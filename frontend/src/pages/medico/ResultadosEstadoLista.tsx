import { Callout } from '../../design-system';

interface ResultadosEstadoListaProps {
  total: number;
  cargando: boolean;
  error: string | null;
  rangoInvalido: boolean;
  avisoConclusion: boolean;
  errorDescarga: boolean;
}

/**
 * ## Cuándo usarlo
 * Para comunicar estados globales del listado institucional de resultados.
 * ## Cuándo no usarlo
 * No lo uses para estados de análisis ni de conclusión dentro de un caso.
 * ## Anatomía
 * Mensaje semántico, resultado de consulta, confirmación y error de descarga.
 * ## Accesibilidad
 * Los cambios usan status o alert según su urgencia.
 * ## Responsive
 * El contenido se adapta al ancho del contenedor sin controles propios.
 */
export function ResultadosEstadoLista({
  total,
  cargando,
  error,
  rangoInvalido,
  avisoConclusion,
  errorDescarga,
}: ResultadosEstadoListaProps) {
  return (
    <>
      <p className="text-small text-muted-foreground">
        La puntuación de clasificación no equivale a riesgo clínico ni a confianza del detector. Los
        resultados de IA requieren valoración médica.
      </p>
      {avisoConclusion ? (
        <Callout tone="success" title="Conclusión disponible" role="status">
          El servidor confirmó la conclusión médica. La predicción original se conserva.
        </Callout>
      ) : null}
      {errorDescarga ? (
        <Callout tone="danger" title="No se pudo descargar el reporte">
          Inténtalo de nuevo desde las acciones de la inferencia.
        </Callout>
      ) : null}
      {!cargando && !error && !rangoInvalido ? (
        <p role="status" className="text-sm text-muted-foreground">
          {total} {total === 1 ? 'resultado' : 'resultados'}
        </p>
      ) : null}
    </>
  );
}
