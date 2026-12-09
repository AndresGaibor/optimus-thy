import { LoaderCircle, RotateCcw, ScanLine } from 'lucide-react';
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
  errorTrabajo: string | null;
  errorConsulta: string | null;
  errorOperacion: string | null;
  errorResultados: string | null;
  puedeAnalizar: boolean;
  preparando: boolean;
  motivoNoAnalizar: string | null;
  onIniciar: () => void;
  onReintentarConsulta: () => void;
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
  errorTrabajo,
  errorConsulta,
  errorOperacion,
  errorResultados,
  puedeAnalizar,
  preparando,
  motivoNoAnalizar,
  onIniciar,
  onReintentarConsulta,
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

  if (estado.clave === 'completado' && resultado && !errorResultados && !errorOperacion) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2">
        <h2 className="text-small font-medium text-foreground">Análisis completado</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={onIniciar}
          disabled={!puedeIniciar}
          title="Crea otro análisis sin borrar el anterior"
        >
          <RotateCcw aria-hidden="true" /> Volver a analizar
        </Button>
        {!puedeIniciar && motivoNoAnalizar ? (
          <p className="basis-full text-caption text-muted-foreground">{motivoNoAnalizar}</p>
        ) : null}
      </div>
    );
  }

  return (
    <section
      aria-labelledby="estado-analisis"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="estado-analisis" className="text-title font-semibold text-foreground">
            {solicitudFallida
              ? 'Solicitud de análisis'
              : mostrarEstadoTrabajo
                ? 'Estado del análisis'
                : estado.clave === 'sin_analizar' || estado.clave === 'sin_ecografia'
                  ? 'Analizar ecografía'
                  : estado.titulo}
          </h2>
          {!mostrarEstadoTrabajo && !preparando && !solicitudFallida ? (
            <p className="text-small text-muted-foreground">
              {estado.clave === 'sin_ecografia' || estado.clave === 'sin_analizar'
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
          Enviando la solicitud al servidor…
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
        <Callout tone="danger" title="No se pudo iniciar o confirmar la solicitud" role="alert">
          {errorOperacion}
        </Callout>
      ) : null}

      {estadoTrabajo === 'completado' && errorResultados ? (
        <Callout tone="warning" title="Resultados sin cargar" role="alert">
          <div className="flex flex-col gap-2">
            <span>La inferencia terminó, pero no se pudieron cargar sus resultados.</span>
            <Button variant="secondary" size="sm" onClick={onReintentarResultados}>
              Reintentar carga de resultados
            </Button>
          </div>
        </Callout>
      ) : null}

      {resultado !== null && !activo && !preparando ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={onIniciar}
          disabled={!puedeIniciar}
        >
          <RotateCcw aria-hidden="true" />
          Volver a analizar
        </Button>
      ) : estado.clave === 'completado' || estado.clave === 'consulta_fallida' ? null : (
        <Button className="h-10 w-full" onClick={onIniciar} disabled={!puedeIniciar}>
          {preparando || activo ? (
            <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          ) : (
            <ScanLine aria-hidden="true" />
          )}
          {preparando
            ? 'Enviando solicitud…'
            : activo
              ? 'Análisis en curso…'
              : 'Analizar ecografía'}
        </Button>
      )}

      {resultado !== null && !activo && !preparando ? (
        <p className="text-caption text-muted-foreground">
          Volver a analizar conserva los resultados anteriores.
        </p>
      ) : null}

      {resultado === null && estadoTrabajo === 'completado' && estado.clave === 'completado' ? (
        <p className="text-small text-muted-foreground">
          El análisis terminó; el resultado aparecerá al cargarse en este panel.
        </p>
      ) : null}
    </section>
  );
}
