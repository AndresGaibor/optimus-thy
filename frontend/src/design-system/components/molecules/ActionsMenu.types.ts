import type { LucideIcon } from 'lucide-react';

/** Acción seleccionable del menú. */
export interface ActionsMenuItem {
  /** Etiqueta visible de la acción. */
  label: string;
  /** Nombre accesible cuando la etiqueta visible necesita más contexto. */
  accessibleLabel?: string | undefined;
  /** Icono decorativo de la acción. */
  icon?: LucideIcon | undefined;
  /** Ejecuta la acción y cierra el menú. */
  onSelect: () => void;
  /** Tono visual; `danger` se reserva para acciones destructivas. */
  tone?: 'default' | 'danger' | undefined;
  /** Deshabilita la acción sin cerrar el menú. */
  disabled?: boolean | undefined;
  /** Explicación del estado deshabilitado. */
  title?: string | undefined;
  /** Dibuja un separador antes de esta acción. */
  separatorBefore?: boolean | undefined;
}

/** Posición calculada del panel respecto al viewport. */
export interface Posicion {
  top: number;
  left: number;
  maxHeight: number;
  arriba: boolean;
}
