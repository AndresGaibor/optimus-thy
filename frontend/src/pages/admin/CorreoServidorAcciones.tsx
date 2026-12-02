import { Save } from 'lucide-react';
import { Button, Callout } from '../../design-system';
import type { MensajeCorreo } from './CorreoServidorForm';

export interface CorreoServidorAccionesProps {
  sinGuardar: boolean;
  guardando: boolean;
  probando: boolean;
  /** Hay otra operación reservada, también desde la plantilla. */
  ocupado: boolean;
  mensaje: MensajeCorreo | null;
  onDescartar: () => void;
}

/**
 * Pie del formulario del servidor: aviso de la última operación y acciones.
 *
 * ## Cuándo usarlo
 * Al final de la tarjeta del formulario SMTP, dentro del propio formulario.
 * ## Cuándo no usarlo
 * No lo uses para la prueba de envío: esa acción vive en el panel de estado guardado.
 * ## Anatomía
 * Aviso opcional, estado de cambios y botones Descartar y Guardar cambios.
 * ## Accesibilidad
 * El estado de cambios se anuncia con `aria-live`; Guardar es el `submit` del formulario y los
 * botones se deshabilitan sin cambios o durante una operación.
 * ## Responsive
 * Se apila sin desbordamiento en móvil y alinea el estado a la izquierda y las acciones a la derecha.
 */
export function CorreoServidorAcciones({
  sinGuardar,
  guardando,
  probando,
  ocupado,
  mensaje,
  onDescartar,
}: CorreoServidorAccionesProps) {
  return (
    <>
      {mensaje ? (
        <div className="border-t border-border p-4 lg:p-6">
          <Callout
            tone={mensaje.tipo === 'ok' ? 'success' : 'danger'}
            role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
          >
            {mensaje.texto}
          </Callout>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 lg:p-6">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {probando
            ? 'Espera a que termine la prueba para guardar.'
            : sinGuardar
              ? 'Cambios sin guardar'
              : 'Sin cambios pendientes'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onDescartar}
            disabled={!sinGuardar || guardando || probando || ocupado}
          >
            Descartar
          </Button>
          <Button type="submit" loading={guardando} disabled={!sinGuardar || probando || ocupado}>
            <Save aria-hidden="true" className="size-4" />
            Guardar cambios
          </Button>
        </div>
      </div>
    </>
  );
}
