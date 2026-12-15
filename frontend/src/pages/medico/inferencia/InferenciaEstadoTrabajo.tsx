import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, LoaderCircle } from 'lucide-react';
import { Button } from '../../../design-system';
import type { EstadoSeguimiento } from '../seguimientoTipos';
import type { ImagenCaso } from '../../../api/imagenes';

const ESTADOS: Record<
  Exclude<EstadoSeguimiento, null>,
  { titulo: string; clase: string; icono: typeof Clock3 }
> = {
  pendiente: { titulo: 'Análisis en espera', clase: 'text-muted-foreground', icono: Clock3 },
  en_proceso: { titulo: 'Análisis en curso', clase: 'text-primary', icono: LoaderCircle },
  completado: { titulo: 'Análisis completado', clase: 'text-success', icono: CheckCircle2 },
  error: { titulo: 'El nuevo análisis no se completó', clase: 'text-danger', icono: AlertTriangle },
  sin_confirmar: {
    titulo: 'No se pudo comprobar el estado del análisis',
    clase: 'text-warning',
    icono: AlertTriangle,
  },
};

interface InferenciaEstadoTrabajoProps {
  estado: EstadoSeguimiento;
  casoCodigo: string;
  imagen: ImagenCaso | null;
  detalle: string | null;
  /** Enlace a los resultados del caso; se ofrece al completar. */
  enlaceResultados?: string;
  onReintentarConsulta: () => void;
}

/** Estado real del trabajo de inferencia; nunca inventa etapas ni porcentajes. */
export function InferenciaEstadoTrabajo({
  estado,
  detalle,
  enlaceResultados,
  onReintentarConsulta,
}: InferenciaEstadoTrabajoProps) {
  if (estado === null) return null;
  const config = ESTADOS[estado];
  const Icono = config.icono;

  return (
    <div
      className="flex flex-col gap-3 border-t border-border pt-4"
      role={estado === 'error' || estado === 'sin_confirmar' ? 'alert' : 'status'}
    >
      <h3 className="sr-only">Estado del análisis</h3>
      <div className={`flex items-center gap-2 text-sm font-medium ${config.clase}`}>
        <Icono
          aria-hidden="true"
          className={
            estado === 'en_proceso' ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'
          }
        />
        <span>{config.titulo}</span>
      </div>
      {estado === 'pendiente' || estado === 'en_proceso' ? (
        <p className="text-small text-muted-foreground">No es necesario enviar otra solicitud.</p>
      ) : null}
      {detalle ? <p className="text-small text-muted-foreground">{detalle}</p> : null}
      {estado === 'completado' && enlaceResultados ? (
        <Button asChild size="sm">
          <Link to={enlaceResultados}>Ver resultados de esta inferencia</Link>
        </Button>
      ) : null}
      {estado === 'sin_confirmar' ? (
        <Button variant="secondary" size="sm" onClick={onReintentarConsulta}>
          Reintentar consulta
        </Button>
      ) : null}
    </div>
  );
}
