import { Save, Send } from 'lucide-react';
import { Button, Card } from '../../design-system';

export type EstadoPlantilla = 'cambios' | 'personalizada' | 'fabrica';

export interface CorreoPlantillaAccionesProps {
  estado: EstadoPlantilla;
  guardando: boolean;
  restaurando: boolean;
  probando: boolean;
  /** Hay otra operación reservada, también desde el servidor SMTP. */
  ocupado: boolean;
  /** Causa visible del bloqueo de la prueba, si la hay. */
  motivoPrueba: string | null;
  onDescartar: () => void;
  onGuardar: () => void;
  onProbar: () => void;
}

const ETIQUETA: Record<EstadoPlantilla, string> = {
  cambios: 'Cambios sin guardar',
  personalizada: 'Plantilla personalizada',
  fabrica: 'Plantilla de fábrica',
};

/**
 * Barra de acciones del editor de la plantilla.
 *
 * ## Cuándo usarlo
 * Encima de las dos columnas de edición y vista previa, para guardar, descartar o probar.
 * ## Cuándo no usarlo
 * No lo uses dentro del formulario SMTP ni como pie duplicado del editor.
 * ## Anatomía
 * Título, estado textual, motivo del bloqueo y acciones Descartar, Enviar prueba y Guardar.
 * ## Accesibilidad
 * El estado se anuncia con `aria-live`; las acciones muestran su carga con `aria-busy` y el
 * motivo del bloqueo queda visible, no solo en el botón deshabilitado.
 * ## Responsive
 * Se apila en móvil y mantiene las acciones a la derecha cuando caben.
 */
export function CorreoPlantillaAcciones({
  estado,
  guardando,
  restaurando,
  probando,
  ocupado,
  motivoPrueba,
  onDescartar,
  onGuardar,
  onProbar,
}: CorreoPlantillaAccionesProps) {
  const sinGuardar = estado === 'cambios';

  return (
    <Card className="min-h-16 p-4 shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-small font-semibold text-foreground">Recuperación de contraseña</h2>
          <p className="text-small text-muted-foreground" aria-live="polite">
            {ETIQUETA[estado]}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onDescartar}
              disabled={!sinGuardar || guardando || restaurando || ocupado}
            >
              Descartar
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onProbar}
              loading={probando}
              disabled={motivoPrueba !== null || probando || ocupado}
            >
              {probando ? null : <Send aria-hidden="true" className="size-4" />}
              Enviar prueba
            </Button>
            <Button
              size="sm"
              onClick={onGuardar}
              loading={guardando}
              disabled={!sinGuardar || guardando || restaurando || ocupado}
            >
              {guardando ? null : <Save aria-hidden="true" className="size-4" />}
              Guardar plantilla
            </Button>
          </div>
          {motivoPrueba ? (
            <p className="max-w-80 text-right text-small text-warning" aria-live="polite">
              {motivoPrueba}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
