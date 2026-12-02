import { AlertTriangle, CheckCircle2, Circle, LoaderCircle, ScanLine } from 'lucide-react';
import { Button, Callout } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';
import { seguimientoActivo, type EstadoSeguimiento } from '../seguimientoTipos';
import { InferenciaEstadoTrabajo } from './InferenciaEstadoTrabajo';

type EstadoRequisito = 'cumplido' | 'pendiente' | 'no_cumplido' | 'no_verificable';

interface Requisito {
  titulo: string;
  estado: EstadoRequisito;
  detalle: string;
}

const REQUISITO: Record<EstadoRequisito, { icono: typeof Circle; clase: string }> = {
  cumplido: { icono: CheckCircle2, clase: 'text-success' },
  pendiente: { icono: Circle, clase: 'text-muted-foreground' },
  no_cumplido: { icono: AlertTriangle, clase: 'text-warning' },
  no_verificable: { icono: AlertTriangle, clase: 'text-warning' },
};

const ESTADO_TEXTO: Record<EstadoRequisito, string> = {
  cumplido: 'Confirmado',
  pendiente: 'Pendiente',
  no_cumplido: 'No cumplido',
  no_verificable: 'No verificable',
};

interface InferenciaPreparacionProps {
  casoDisponible: boolean;
  casoCodigo: string;
  casoId: string;
  cargandoCaso: boolean;
  errorCaso: string | null;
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

function RequisitoFila({ requisito }: { requisito: Requisito }) {
  const config = REQUISITO[requisito.estado];
  const Icono = config.icono;
  return (
    <li className="flex items-start gap-2">
      <Icono aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${config.clase}`} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{requisito.titulo}</span>
        <span className="text-small text-muted-foreground">
          {ESTADO_TEXTO[requisito.estado]} · {requisito.detalle}
        </span>
      </div>
    </li>
  );
}

/** Preparación del análisis y estado real del trabajo en una sola superficie. */
export function InferenciaPreparacion({
  casoDisponible,
  casoCodigo,
  casoId,
  cargandoCaso,
  errorCaso,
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
  const requisitos: Requisito[] = [
    {
      titulo: 'Caso disponible',
      estado: cargandoCaso
        ? 'pendiente'
        : errorCaso || !casoDisponible
          ? 'no_cumplido'
          : 'cumplido',
      detalle: cargandoCaso
        ? 'Cargando el caso'
        : errorCaso || !casoDisponible
          ? 'El caso no está disponible'
          : `Caso ${casoCodigo}`,
    },
    {
      titulo: 'Ecografía seleccionada',
      estado: imagenValida ? 'cumplido' : 'pendiente',
      detalle: imagenValida
        ? `Imagen ${imagen.id.slice(0, 8)} lista`
        : 'Selecciona una ecografía válida del caso',
    },
  ];
  const puedeIniciar = puedeAnalizar && imagenValida && !activo && !preparando;

  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">
          {preparando
            ? 'Preparando análisis'
            : activo
              ? 'Estado del análisis'
              : 'Preparar análisis'}
        </h2>
        <p className="text-small text-muted-foreground">
          {activo
            ? 'El seguimiento continúa mientras permaneces en esta pantalla.'
            : 'Requisitos para iniciar la inferencia.'}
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
          <ul className="flex flex-col gap-3" aria-label="Requisitos del análisis">
            {requisitos.map((requisito) => (
              <RequisitoFila key={requisito.titulo} requisito={requisito} />
            ))}
          </ul>
          {errorOperacion && estadoTrabajo === null ? (
            <Callout tone="danger" title="Solicitud no confirmada" role="alert">
              {errorOperacion}
            </Callout>
          ) : null}
          {estadoTrabajo === 'completado' ? (
            <InferenciaEstadoTrabajo
              estado={estadoTrabajo}
              casoCodigo={casoCodigo}
              imagen={trabajoImagen}
              detalle={errorTrabajo}
              enlaceResultados={`/medico/casos/${casoId}?tab=resultados`}
              onReintentarConsulta={onReintentarConsulta}
            />
          ) : estadoTrabajo === 'error' ? (
            <InferenciaEstadoTrabajo
              estado={estadoTrabajo}
              casoCodigo={casoCodigo}
              imagen={trabajoImagen}
              detalle={errorTrabajo}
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
      {!preparando && !activo ? (
        <p className="text-small text-muted-foreground">
          Se procesará una ecografía por solicitud.
        </p>
      ) : null}
      {!puedeIniciar && !preparando && !activo && motivoNoAnalizar ? (
        <p className="text-small text-warning">{motivoNoAnalizar}</p>
      ) : null}
    </section>
  );
}
