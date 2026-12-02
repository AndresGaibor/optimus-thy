import { useRef, useState } from 'react';
import type { ModeloIA } from '../../api/modelos';
import { Button, Callout, Dialog } from '../../design-system';
import type { ResultadoActivacion } from './modelosTipos';

interface ModeloActivacionDialogProps {
  /** Versión elegida en la tabla; `null` cierra el diálogo. */
  modelo: ModeloIA | null;
  /** Modelos activos actuales para mostrar el estado real antes de confirmar. */
  activos: ModeloIA[];
  onCerrar: () => void;
  onConfirmar: (modelo: ModeloIA) => Promise<ResultadoActivacion>;
}

function nombreDe(modelo: ModeloIA): string {
  return `${modelo.nombre} ${modelo.version}`;
}

/**
 * Confirmación para sustituir la versión activa de los modelos de IA.
 *
 * ## Cuándo usarlo
 * Desde la acción «Activar» de una versión inactiva.
 * ## Cuándo no usarlo
 * Para registrar paquetes ni para desactivar modelos.
 * ## Anatomía
 * Estado actual, modelo seleccionado, nota de recarga del servicio, error de la operación y pie
 * con Cancelar y Confirmar activación.
 * ## Accesibilidad
 * El diálogo se nombra con su título; el error y el estado de la operación se anuncian; durante
 * la solicitud no se puede cerrar con Escape ni con el velo.
 * ## Responsive
 * Centrado, ancho del sistema; las dos versiones se apilan y el texto largo rompe línea.
 */
export function ModeloActivacionDialog({
  modelo,
  activos,
  onCerrar,
  onConfirmar,
}: ModeloActivacionDialogProps) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noConfirmado, setNoConfirmado] = useState(false);
  const enviandoRef = useRef(false);

  const cerrar = () => {
    if (enviandoRef.current) return;
    setError(null);
    setNoConfirmado(false);
    onCerrar();
  };

  const confirmar = async () => {
    if (!modelo || enviandoRef.current) return;
    enviandoRef.current = true;
    setEnviando(true);
    setError(null);
    setNoConfirmado(false);
    try {
      const resultado = await onConfirmar(modelo);
      if (resultado.ok) {
        onCerrar();
      } else {
        setError(resultado.mensaje ?? 'No se pudo activar el modelo.');
        setNoConfirmado(resultado.estadoNoConfirmado === true);
      }
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialog
      open={modelo !== null}
      onOpenChange={(valor) => {
        if (!valor) cerrar();
      }}
      title="Activar modelo"
      description="El modelo seleccionado sustituirá a la versión activa del sistema."
      footer={
        <>
          <Button variant="outline" onClick={cerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={() => void confirmar()} loading={enviando} disabled={enviando}>
            Confirmar activación
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <section className="rounded-card border border-border bg-surface-subtle p-3">
          <h3 className="text-small font-medium text-muted-foreground">
            Modelo activo actualmente
          </h3>
          {activos.length === 0 ? (
            <p className="mt-1 text-sm text-foreground">No hay ningún modelo activo.</p>
          ) : activos.length > 1 ? (
            <p className="mt-1 text-sm text-foreground">
              Hay {activos.length} modelos activos a la vez (inconsistencia):{' '}
              {activos.map((activo) => nombreDe(activo)).join(', ')}.
            </p>
          ) : (
            <p className="mt-1 text-sm font-medium text-foreground">
              {activos[0] ? nombreDe(activos[0]) : null}
            </p>
          )}
        </section>

        <section className="rounded-card border border-border p-3">
          <h3 className="text-small font-medium text-muted-foreground">Modelo seleccionado</h3>
          <p className="mt-1 text-sm font-medium text-foreground">
            {modelo ? nombreDe(modelo) : null}
          </p>
        </section>

        <Callout tone="info">
          El servicio de IA deberá recargar los pesos. La operación puede tardar.
        </Callout>

        {enviando ? (
          <p className="text-sm text-muted-foreground" role="status">
            Activando modelo…
          </p>
        ) : null}

        {error ? (
          <Callout tone="danger" title="No se pudo activar el modelo" role="alert">
            {error === 'No se pudo activar el modelo.' ? null : <p>{error}</p>}
            {noConfirmado ? (
              <p className="mt-1">No se pudo confirmar el estado activo. Revisa el listado.</p>
            ) : error === 'No se pudo activar el modelo.' ? (
              <p>Reintenta la operación.</p>
            ) : null}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
