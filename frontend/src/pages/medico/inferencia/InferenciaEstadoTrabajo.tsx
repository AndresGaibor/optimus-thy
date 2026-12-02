import { AlertTriangle, CheckCircle2, Clock3, LoaderCircle } from 'lucide-react';
import { Button } from '../../../design-system';
import type { EstadoSeguimiento } from '../seguimientoTipos';
import type { ImagenCaso } from '../../../api/imagenes';
import { formatearDimensiones } from '../visor/formato';

const ESTADOS: Record<
  Exclude<EstadoSeguimiento, null>,
  { titulo: string; clase: string; icono: typeof Clock3 }
> = {
  pendiente: { titulo: 'Inferencia en cola', clase: 'text-muted-foreground', icono: Clock3 },
  en_proceso: { titulo: 'Analizando ecografía', clase: 'text-primary', icono: LoaderCircle },
  completado: { titulo: 'Inferencia completada', clase: 'text-success', icono: CheckCircle2 },
  error: { titulo: 'Error confirmado', clase: 'text-danger', icono: AlertTriangle },
  sin_confirmar: {
    titulo: 'No se pudo confirmar el estado del trabajo',
    clase: 'text-warning',
    icono: AlertTriangle,
  },
};

interface InferenciaEstadoTrabajoProps {
  estado: EstadoSeguimiento;
  casoCodigo: string;
  imagen: ImagenCaso | null;
  detalle: string | null;
  onReintentarConsulta: () => void;
}

/** Estado real del trabajo de inferencia; nunca inventa etapas ni porcentajes. */
export function InferenciaEstadoTrabajo({
  estado,
  casoCodigo,
  imagen,
  detalle,
  onReintentarConsulta,
}: InferenciaEstadoTrabajoProps) {
  if (estado === null) return null;
  const config = ESTADOS[estado];
  const Icono = config.icono;
  const esperando = estado === 'pendiente' || estado === 'en_proceso';

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" role="status">
      <h3 className="sr-only">Estado del análisis</h3>
      <div className={`flex items-center gap-2 text-sm font-medium ${config.clase}`}>
        <Icono
          aria-hidden="true"
          className={esperando ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'}
        />
        <span>{config.titulo}</span>
      </div>
      <dl className="flex flex-col gap-2 text-small">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Caso</dt>
          <dd className="font-medium text-foreground">{casoCodigo}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Imagen</dt>
          <dd className="font-medium text-foreground">
            {imagen
              ? `Imagen ${imagen.id.slice(0, 8)} · ${imagen.formato.toUpperCase()} · ${formatearDimensiones(imagen.ancho, imagen.alto)}`
              : 'Imagen asociada'}
          </dd>
        </div>
      </dl>
      {esperando ? (
        <p className="text-small text-muted-foreground">
          El análisis puede tardar hasta un minuto. No hace falta pulsar de nuevo: el resultado
          aparecerá en la pestaña Resultados del caso.
        </p>
      ) : null}
      {detalle ? <p className="text-small text-muted-foreground">{detalle}</p> : null}
      {estado === 'sin_confirmar' ? (
        <Button variant="secondary" size="sm" onClick={onReintentarConsulta}>
          Reintentar consulta
        </Button>
      ) : null}
    </div>
  );
}
