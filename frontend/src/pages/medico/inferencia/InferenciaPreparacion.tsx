import { LoaderCircle, ScanLine } from 'lucide-react';
import { Badge, Button, Callout } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import { seguimientoActivo, type EstadoSeguimiento } from '../seguimientoTipos';
import { estadoClinico } from './estadoClinico';
import { InferenciaEstadoTrabajo } from './InferenciaEstadoTrabajo';

interface InferenciaPreparacionProps {
  casoCodigo: string;
  imagen: ImagenCaso | null;
  imagenes: ImagenCaso[];
  estadoTrabajo: EstadoSeguimiento;
  trabajoImagen: ImagenCaso | null;
  resultado: Inferencia | null;
  resultadoVerificado: boolean;
  errorTrabajo: string | null;
  errorConsulta: string | null;
  trabajoInferenciaId: string | null;
  errorOperacion: string | null;
  encoladoIncierto: boolean;
  errorResultados: string | null;
  puedeAnalizar: boolean;
  preparando: boolean;
  motivoNoAnalizar: string | null;
  onIniciar: () => void;
  onReintentarConsulta: () => void;
  onComprobarEstado: () => void;
  onReintentarResultados: () => void;
}

/**
 * Superficie única del estado del análisis.
 *
 * Mientras hay trabajo activo o un fallo consultable muestra el estado real;
 * con un resultado previo, volver a analizar queda como acción secundaria.
 */
export function InferenciaPreparacion({
  casoCodigo,
  imagen,
  imagenes,
  estadoTrabajo,
  trabajoImagen,
  resultado,
  resultadoVerificado,
  errorTrabajo,
  errorConsulta,
  trabajoInferenciaId,
  errorOperacion,
  encoladoIncierto,
  errorResultados,
  puedeAnalizar,
  preparando,
  motivoNoAnalizar,
  onIniciar,
  onReintentarConsulta,
  onComprobarEstado,
  onReintentarResultados,
}: InferenciaPreparacionProps) {
  const activo = seguimientoActivo(estadoTrabajo);
  const mostrarEstadoTrabajo = !preparando && (activo || estadoTrabajo === 'error');
  const solicitudFallida = errorOperacion !== null && estadoTrabajo === null;
  const imagenValida = imagen !== null && imagenes.some((item) => item.id === imagen.id);
  const puedeIniciar = puedeAnalizar && imagenValida && !activo && !preparando;
  const estado = estadoClinico({
    imagen,
    preparando,
    estadoTrabajo,
    resultado,
    errorConsulta,
  });

  return (
    <section
      aria-labelledby="estado-analisis"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="estado-analisis" className="text-title font-semibold text-foreground">
            Análisis de esta ecografía
          </h2>
          {!mostrarEstadoTrabajo && !preparando && !solicitudFallida ? (
            <p className="text-small text-muted-foreground">
              {estadoTrabajo === 'completado' && trabajoInferenciaId === null
                ? 'No se pudo confirmar qué resultado corresponde a este trabajo.'
                : estadoTrabajo === 'completado' && !resultadoVerificado
                  ? 'Análisis terminado; resultado pendiente de cargar'
                  : estado.clave === 'sin_analizar' || estado.clave === 'sin_ecografia'
                    ? (motivoNoAnalizar ?? estado.detalle)
                    : estado.detalle}
            </p>
          ) : null}
        </div>
        {estado.clave === 'sin_analizar' ? <Badge tone="neutral">Sin analizar</Badge> : null}
      </div>

      {preparando ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          Enviando solicitud…
        </div>
      ) : activo || estadoTrabajo === 'error' ? (
        <InferenciaEstadoTrabajo
          estado={estadoTrabajo}
          casoCodigo={casoCodigo}
          imagen={trabajoImagen}
          detalle={errorConsulta ?? errorTrabajo}
          onReintentarConsulta={onReintentarConsulta}
        />
      ) : null}

      {errorOperacion && estadoTrabajo === null ? (
        <Callout
          tone="danger"
          title={
            encoladoIncierto
              ? 'No se pudo confirmar la solicitud'
              : 'El nuevo análisis no se completó'
          }
          role="alert"
        >
          <div className="flex flex-col gap-2">
            <span>{errorOperacion}</span>
            {encoladoIncierto ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={onComprobarEstado}
                disabled={preparando}
              >
                Comprobar estado
              </Button>
            ) : null}
          </div>
        </Callout>
      ) : null}

      {estadoTrabajo === 'completado' && !resultadoVerificado ? (
        <Callout
          tone="warning"
          title={
            trabajoInferenciaId === null
              ? 'No se pudo confirmar qué resultado corresponde a este trabajo'
              : errorResultados
                ? 'Resultado no verificable: No se pudieron verificar los resultados'
                : 'Análisis terminado; resultado pendiente de cargar'
          }
          role={errorResultados ? 'alert' : 'status'}
        >
          {trabajoInferenciaId !== null ? (
            <Button variant="secondary" size="sm" onClick={onReintentarResultados}>
              Cargar resultado
            </Button>
          ) : null}
        </Callout>
      ) : null}

      {resultado === null &&
      estadoTrabajo !== 'completado' &&
      (!solicitudFallida || !encoladoIncierto) ? (
        <Button className="h-10 w-full" onClick={onIniciar} disabled={!puedeIniciar}>
          {preparando || activo ? (
            <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          ) : (
            <ScanLine aria-hidden="true" />
          )}
          {preparando ? 'Enviando solicitud…' : 'Analizar ecografía'}
        </Button>
      ) : null}
    </section>
  );
}
