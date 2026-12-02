import { Button, Dialog } from '../../design-system';

export interface CorreoConfirmacionesProps {
  /** El guardado espera confirmación por cambios en el modo inactivo. */
  guardadoPendiente: boolean;
  /** Modo que se guardará. */
  modoActivo: 'Diseño' | 'HTML';
  /** Modo con cambios que el payload no incluirá. */
  modoInactivo: 'Diseño' | 'HTML';
  onCambiarGuardado: (abierto: boolean) => void;
  onGuardarDeTodosModos: () => void;
  /** La restauración de fábrica pide confirmación. */
  restaurarAbierto: boolean;
  restaurando: boolean;
  onCambiarRestaurar: (abierto: boolean) => void;
  onRestaurar: () => void;
}

/**
 * Diálogos de confirmación de la administración del correo.
 *
 * ## Cuándo usarlo
 * En la página de Correo, para avisar del modo inactivo al guardar y para confirmar la
 * restauración de la plantilla de fábrica.
 * ## Cuándo no usarlo
 * Para confirmar la prueba de envío ni para guardar el servidor SMTP.
 * ## Anatomía
 * Dos diálogos independientes con su título, descripción y pie de acciones.
 * ## Accesibilidad
 * Cada diálogo se nombra con su título; el de restauración no se cierra mientras la operación
 * está en curso.
 * ## Responsive
 * Ancho del sistema, centrados; el texto de la descripción envuelve sin desbordar.
 */
export function CorreoConfirmaciones({
  guardadoPendiente,
  modoActivo,
  modoInactivo,
  onCambiarGuardado,
  onGuardarDeTodosModos,
  restaurarAbierto,
  restaurando,
  onCambiarRestaurar,
  onRestaurar,
}: CorreoConfirmacionesProps) {
  return (
    <>
      <Dialog
        open={guardadoPendiente}
        onOpenChange={onCambiarGuardado}
        title="Guardar cambios pendientes"
        description={`El contenido de ${modoInactivo} tiene cambios que no se guardarán: la plantilla se guardará solo con el modo ${modoActivo}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => onCambiarGuardado(false)}>
              Cancelar
            </Button>
            <Button onClick={onGuardarDeTodosModos}>Guardar de todos modos</Button>
          </>
        }
      />

      <Dialog
        open={restaurarAbierto}
        onOpenChange={(abierto) => {
          if (!restaurando) onCambiarRestaurar(abierto);
        }}
        title="Restaurar plantilla de fábrica"
        description="Sustituye la plantilla guardada y descarta las modificaciones pendientes, si existen."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => onCambiarRestaurar(false)}
              disabled={restaurando}
            >
              Cancelar
            </Button>
            <Button onClick={onRestaurar} loading={restaurando}>
              Restaurar plantilla
            </Button>
          </>
        }
      />
    </>
  );
}
