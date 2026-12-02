import { FileArchive } from 'lucide-react';
import { Button } from '../../design-system';
import { tamanoEnMiB } from './modelosIA';

interface ArchivoElegidoProps {
  archivo: File;
  deshabilitado: boolean;
  onCambiar: () => void;
  onQuitar: () => void;
}

/**
 * Fila compacta del paquete ya elegido en el diálogo de subida.
 *
 * ## Cuándo usarlo
 * En lugar de la zona de arrastre después de validar un archivo ZIP.
 * ## Cuándo no usarlo
 * Antes de elegir archivo ni para subidas que no aceptan un único ZIP.
 * ## Anatomía
 * Icono, nombre, tamaño en MiB y acciones de cambiar y quitar.
 * ## Accesibilidad
 * El nombre completo queda en el texto y en el `title`; las acciones son botones nativos con
 * su texto visible.
 * ## Responsive
 * Envuelve acciones bajo el nombre cuando no caben; no recorta el nombre del archivo.
 */
export function ArchivoElegido({
  archivo,
  deshabilitado,
  onCambiar,
  onQuitar,
}: ArchivoElegidoProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface-subtle px-3 py-2">
      <FileArchive aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span
        className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
        title={archivo.name}
      >
        {archivo.name}
      </span>
      <span className="text-small text-muted-foreground">{tamanoEnMiB(archivo.size)}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onCambiar} disabled={deshabilitado}>
          Cambiar archivo
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-danger hover:text-danger"
          onClick={onQuitar}
          disabled={deshabilitado}
        >
          Quitar archivo
        </Button>
      </div>
    </div>
  );
}
