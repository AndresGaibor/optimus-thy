import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

const CLAVE = 'optimus-tema';

function temaInicial(): boolean {
  const guardado = window.localStorage.getItem(CLAVE);
  if (guardado === 'oscuro') return true;
  if (guardado === 'claro') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/**
 * ## Cuándo usarlo
 * En el pie de la navegación para alternar entre los temas claro y oscuro.
 * ## Cuándo no usarlo
 * No lo uses como acción principal de una página ni para representar estados clínicos.
 * ## Anatomía
 * Botón con icono de sol o luna y texto que nombra el tema de destino.
 * ## Accesibilidad
 * Expone `aria-pressed` y un nombre accesible que describe el cambio; es operable con teclado y conserva el foco visible.
 * ## Responsive
 * Ocupa el ancho disponible en la barra lateral y en el cajón móvil, sin cambios de tamaño.
 */
export function ThemeToggle() {
  const [oscuro, setOscuro] = useState(temaInicial);

  const alternar = () => {
    const siguiente = !oscuro;
    setOscuro(siguiente);
    document.documentElement.classList.toggle('dark', siguiente);
    window.localStorage.setItem(CLAVE, siguiente ? 'oscuro' : 'claro');
  };

  return (
    <button
      type="button"
      aria-pressed={oscuro}
      onClick={alternar}
      className="flex min-h-8.5 w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm font-normal text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-accent"
    >
      {oscuro ? (
        <Sun aria-hidden="true" className="size-4 shrink-0" />
      ) : (
        <Moon aria-hidden="true" className="size-4 shrink-0" />
      )}
      {oscuro ? 'Usar tema claro' : 'Usar tema oscuro'}
    </button>
  );
}
