import { Button, Spinner } from '../../../design-system';

interface VisorEstadoProps {
  /** Falla la carga de la imagen visible. */
  fallo: boolean;
  /** Se está refrescando el listado para obtener otra URL firmada. */
  actualizando: boolean;
  /** Solicita una nueva URL y el mismo id. */
  onReintentar: () => void;
}

/** Estado de carga o error de la imagen visible del visor. */
export function VisorEstado({ fallo, actualizando, onReintentar }: VisorEstadoProps) {
  if (!fallo) {
    return (
      <div className="visor-overlay">
        <Spinner size="lg" label="Cargando la imagen" className="visor-muted" />
      </div>
    );
  }

  return (
    <div className="visor-overlay" role="alert">
      <div className="visor-error">
        <p>No se pudo cargar la imagen. Pulsa Reintentar para volver a cargarla.</p>
        <Button
          variant="outline"
          className="visor-control"
          onClick={onReintentar}
          loading={actualizando}
        >
          Reintentar
        </Button>
      </div>
    </div>
  );
}
