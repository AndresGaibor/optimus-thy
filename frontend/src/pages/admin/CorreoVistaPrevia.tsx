import { Monitor, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Button, Callout } from '../../design-system';
import { cn } from '../../design-system';
import type { EstadoVista, VistaCorreo } from './plantillaCorreo';

export interface CorreoVistaPreviaProps {
  vista: VistaCorreo | null;
  estado: EstadoVista;
  error: string | null;
  onReintentar: () => void;
}

/**
 * Panel de vista previa con el asunto y el HTML que compone el servidor.
 *
 * ## Cuándo usarlo
 * A la derecha del editor, para revisar el correo con datos de ejemplo antes de guardar.
 * ## Cuándo no usarlo
 * No sirve para enviar ni para editar: el HTML de la respuesta es la única fuente del cuerpo.
 * ## Anatomía
 * Encabezado con título y selector Escritorio/Móvil, simulación con fondo suave, correo centrado,
 * asunto real, `iframe` aislado y avisos de actualización, error o desactualización.
 * ## Accesibilidad
 * El selector es un grupo con `aria-pressed`; el `iframe` lleva título; los estados se anuncian
 * con `role="status"` y el error con `role="alert"`.
 * ## Responsive
 * Se pega al borde superior desde `xl`; el ancho del correo se limita a 600 px o 320 px sin
 * provocar scroll horizontal.
 */
export function CorreoVistaPrevia({ vista, estado, error, onReintentar }: CorreoVistaPreviaProps) {
  const [ancho, setAncho] = useState<'escritorio' | 'movil'>('escritorio');

  return (
    <aside className="h-fit min-w-0 xl:sticky xl:top-6">
      <div className="rounded-card border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-small font-semibold text-foreground">Vista previa</h2>
            <p className="text-small text-muted-foreground">Datos de ejemplo</p>
          </div>
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Ancho de la vista previa"
          >
            <Button
              variant={ancho === 'escritorio' ? 'default' : 'outline'}
              size="sm"
              aria-pressed={ancho === 'escritorio'}
              onClick={() => setAncho('escritorio')}
            >
              <Monitor aria-hidden="true" className="size-4" />
              Escritorio
            </Button>
            <Button
              variant={ancho === 'movil' ? 'default' : 'outline'}
              size="sm"
              aria-pressed={ancho === 'movil'}
              onClick={() => setAncho('movil')}
            >
              <Smartphone aria-hidden="true" className="size-4" />
              Móvil
            </Button>
          </div>
        </div>

        <div className="bg-surface-subtle p-4">
          {vista ? (
            <div
              className={cn(
                'mx-auto w-full overflow-hidden rounded-card border border-border bg-white',
                ancho === 'movil' ? 'max-w-80' : 'max-w-150',
              )}
            >
              <div className="grid gap-0.5 border-b border-border bg-surface px-4 py-3">
                <p className="text-small font-medium text-foreground">OPTIMUS-THY</p>
                <p className="text-caption text-muted-foreground">
                  Correo simulado con datos de ejemplo
                </p>
                <p className="text-small font-semibold text-foreground">{vista.asunto}</p>
              </div>
              <iframe
                title="Vista previa del correo"
                sandbox=""
                srcDoc={vista.html}
                className="h-128 w-full bg-white"
              />
            </div>
          ) : (
            <p className="text-small text-muted-foreground">Sin vista previa disponible.</p>
          )}

          {estado === 'desactualizada' ? (
            <p role="status" className="mt-3 text-small text-muted-foreground">
              La vista previa está desactualizada respecto al borrador.
            </p>
          ) : null}

          {estado === 'actualizando' ? (
            <p role="status" className="mt-3 text-small text-muted-foreground">
              Actualizando la vista previa…
            </p>
          ) : null}

          {error ? (
            <div className="mt-3">
              <Callout tone={vista ? 'warning' : 'danger'} role="alert">
                <p>{error}</p>
                <Button className="mt-2" variant="outline" size="sm" onClick={onReintentar}>
                  Reintentar
                </Button>
              </Callout>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
