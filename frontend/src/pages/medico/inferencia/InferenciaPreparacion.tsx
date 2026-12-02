import { LoaderCircle, ScanLine } from 'lucide-react';
import { Button, Callout } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';
import { seguimientoActivo, type EstadoSeguimiento } from '../seguimientoTipos';
import { InferenciaEstadoTrabajo } from './InferenciaEstadoTrabajo';

interface InferenciaPreparacionProps {
  casoCodigo: string;
  casoId: string;
  imagen: ImagenCaso | null;
  imagenes: ImagenCaso[];
  estadoTrabajo: EstadoSeguimiento;
  trabajoImagen: ImagenCaso | null;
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

/** Un solo paso: analizar la ecografía elegida y ver el estado real del trabajo. */
export function InferenciaPreparacion({
  casoCodigo,
  casoId,
  imagen,
  imagenes,
  estadoTrabajo,
  trabajoImagen,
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
  const imagenValida = imagen !== null && imagenes.some((item) => item.id === imagen.id);
  const puedeIniciar = puedeAnalizar && imagenValida && !activo && !preparando;
  const terminado = estadoTrabajo === 'completado' || estadoTrabajo === 'error';

  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">Analizar ecografía</h2>
        <p className="text-small text-muted-foreground">
          {activo || preparando
            ? 'El seguimiento continúa mientras permaneces en esta pantalla.'
            : imagenValida
              ? `Ecografía ${imagen.id.slice(0, 8)} lista para analizar.`
              : 'Elige una ecografía de la lista.'}
        </p>
      </div>

      {preparando ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          Enviando la solicitud al servidor…
        </div>
      ) : activo ? (
        <InferenciaEstadoTrabajo
          estado={estadoTrabajo}
          casoCodigo={casoCodigo}
          imagen={trabajoImagen}
          detalle={errorConsulta}
          onReintentarConsulta={onReintentarConsulta}
        />
      ) : (
        <>
          {errorOperacion && estadoTrabajo === null ? (
            <Callout tone="danger" title="Solicitud no confirmada" role="alert">
              {errorOperacion}
            </Callout>
          ) : null}
          {terminado ? (
            <InferenciaEstadoTrabajo
              estado={estadoTrabajo}
              casoCodigo={casoCodigo}
              imagen={trabajoImagen}
              detalle={errorTrabajo}
              {...(estadoTrabajo === 'completado'
                ? { enlaceResultados: `/medico/casos/${casoId}?tab=resultados` }
                : {})}
              onReintentarConsulta={onReintentarConsulta}
            />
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
        </>
      )}
      <Button className="h-10 w-full" onClick={onIniciar} disabled={!puedeIniciar}>
        {preparando || activo ? (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        ) : (
          <ScanLine aria-hidden="true" />
        )}
        {preparando ? 'Enviando solicitud…' : activo ? 'Análisis en curso…' : 'Iniciar análisis'}
      </Button>
      {!puedeIniciar && !preparando && !activo && motivoNoAnalizar ? (
        <p className="text-small text-warning">{motivoNoAnalizar}</p>
      ) : null}
    </section>
  );
}
