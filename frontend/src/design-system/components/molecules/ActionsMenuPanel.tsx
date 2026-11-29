import { Fragment, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import type { ActionsMenuItem, Posicion } from './ActionsMenu.types';

interface ActionsMenuPanelProps {
  panelId: string;
  label: string;
  posicion: Posicion;
  items: ActionsMenuItem[];
  panelRef: RefObject<HTMLDivElement>;
  onKeyDown: (evento: KeyboardEvent<HTMLDivElement>) => void;
  onSelect: (item: ActionsMenuItem) => void;
}

/**
 * ## Cuándo usarlo
 * Solo desde `ActionsMenu`; no es un panel independiente.
 * ## Cuándo no usarlo
 * No lo uses suelto en una página ni para menús de navegación.
 * ## Anatomía
 * - Portal en el cuerpo con `role="menu"`, separadores y un `menuitem` por acción con icono y etiqueta.
 * ## Accesibilidad
 * Conserva el nombre del menú y el foco por flechas, Inicio, Fin, Escape y Tab que gestiona `ActionsMenu`; las acciones deshabilitadas usan `aria-disabled`.
 * ## Responsive
 * Se posiciona junto al disparador, mide su tamaño efectivo y permanece dentro del viewport desde 360 px.
 */
export function ActionsMenuPanel({
  panelId,
  label,
  posicion,
  items,
  panelRef,
  onKeyDown,
  onSelect,
}: ActionsMenuPanelProps) {
  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      style={{
        top: posicion.top,
        left: posicion.left,
        maxHeight: posicion.maxHeight,
        transform: posicion.arriba ? 'translateY(-100%)' : undefined,
      }}
      className="fixed z-50 flex w-56 flex-col gap-0.5 overflow-y-auto rounded-control border border-border bg-surface p-1 shadow-md"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Fragment key={`${item.label}-${item.accessibleLabel ?? ''}`}>
            {item.separatorBefore ? (
              <div role="separator" className="my-1 border-t border-border" />
            ) : null}
            <button
              type="button"
              role="menuitem"
              aria-label={item.accessibleLabel ?? item.label}
              aria-disabled={item.disabled || undefined}
              title={item.title}
              onClick={() => onSelect(item)}
              className={cn(
                'flex min-h-9 w-full items-center gap-2 rounded-control px-2 text-left text-sm font-medium transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                item.disabled && 'cursor-not-allowed opacity-50',
                item.tone === 'danger'
                  ? 'text-danger hover:bg-surface-subtle focus-visible:text-danger'
                  : 'text-foreground hover:bg-surface-subtle',
              )}
            >
              {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0" /> : null}
              <span className="min-w-0">{item.label}</span>
            </button>
          </Fragment>
        );
      })}
    </div>,
    document.body,
  );
}
