import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandMark } from '../atoms/BrandMark';
import { Button } from '../atoms/Button';
import { SidebarBody, type SidebarNavItem } from './SidebarBody';

export type { SidebarNavItem } from './SidebarBody';

export interface SidebarLayoutProps {
  /** Elementos de la navegación principal. */
  navItems: SidebarNavItem[];
  /** Nombre accesible de la navegación; por defecto, «Navegación principal». */
  navLabel?: string;
  /** Identidad de la sesión (p. ej. `ProfileMenu`); no la gestiona. */
  sessionInfo?: ReactNode | undefined;
  /** Acciones de sesión. */
  sessionActions?: ReactNode | undefined;
  /** Enlaces utilitarios bajo la navegación, antes del control de cuenta. */
  footerNavItems?: SidebarNavItem[] | undefined;
  /** Marca opcional; por defecto, `BrandMark`. */
  brand?: ReactNode | undefined;
  /** Texto del enlace para saltar al contenido; valor predeterminado «Saltar al contenido». */
  skipLinkLabel?: string;
  /** Nombre del botón que abre el menú móvil; valor predeterminado «Abrir menú». */
  menuLabel?: string;
  /** Nombre del botón que cierra el menú móvil; valor predeterminado «Cerrar menú». */
  closeMenuLabel?: string;
  /** `id` del `<main>`, destino del enlace de salto; por defecto, `contenido`. */
  mainId?: string;
  /** Etiqueta del rol mostrada bajo la marca. */
  roleLabel?: string | undefined;
  /** Acción de cambio de rol. */
  onRoleChange?: (() => void) | undefined;
  /** Etiqueta de la acción de cambio de rol; valor predeterminado en el botón. */
  roleChangeLabel?: string | undefined;
  /** Contenido de la página. */
  children: ReactNode;
}

/**
 * ## Cuándo usarlo
 * Para organizar páginas autenticadas con navegación lateral, sesión y contenido.
 * ## Cuándo no usarlo
 * No lo uses en páginas públicas ni para decidir permisos.
 * ## Anatomía
 * Enlace de salto, barra lateral fija de 232 px, cabecera móvil, cajón modal y `<main>`; la marca y el rol se comparten en ambos modos.
 * ## Accesibilidad
 * El enlace de salto apunta al `<main id={mainId}>`; el cajón usa `aria-expanded` vía Radix, `aria-label` en abrir/cerrar y título accesible. Escape/cierre restauran foco; los enlaces y botones son teclado operables.
 * ## Responsive
 * Menos de 64rem muestra cabecera y menú (`lg:hidden`); a 1366 px la barra de 232 px (`w-(--width-sidebar)`) aparece (`lg:block`) y el layout pasa a fila. El contenido usa 16 px de padding por debajo de 64rem y 24 px desde 64rem.
 */
export function SidebarLayout({
  navItems,
  navLabel = 'Navegación principal',
  sessionInfo,
  sessionActions,
  footerNavItems,
  brand = <BrandMark />,
  skipLinkLabel = 'Saltar al contenido',
  menuLabel = 'Abrir menú',
  closeMenuLabel = 'Cerrar menú',
  mainId = 'contenido',
  roleLabel,
  onRoleChange,
  roleChangeLabel = 'Cambiar rol',
  children,
}: SidebarLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const desktopSidebarRef = useRef<HTMLElement>(null);
  const isDesktopRef = useRef(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;

    const mediaQuery = window.matchMedia('(min-width: 64rem)');
    const syncDesktopState = () => {
      isDesktopRef.current = mediaQuery.matches;
      if (mediaQuery.matches) setMenuOpen(false);
    };

    syncDesktopState();
    mediaQuery.addEventListener('change', syncDesktopState);
    return () => mediaQuery.removeEventListener('change', syncDesktopState);
  }, []);

  const bodyProps = {
    navItems,
    navLabel,
    sessionInfo,
    sessionActions,
    footerNavItems,
    brand,
    roleLabel,
    onRoleChange,
    roleChangeLabel,
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle text-foreground lg:flex-row">
      <nav aria-label="Navegación de salto" className="h-0">
        <a
          href={`#${mainId}`}
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
        >
          {skipLinkLabel}
        </a>
      </nav>

      <aside
        ref={desktopSidebarRef}
        tabIndex={-1}
        className="hidden w-(--width-sidebar) shrink-0 border-r border-sidebar-border bg-surface-sidebar text-sidebar-fg lg:sticky lg:top-0 lg:block lg:h-screen lg:overflow-y-auto"
      >
        <SidebarBody {...bodyProps} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-sidebar-border bg-surface-sidebar px-4 py-2 text-sidebar-fg lg:hidden">
        <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogPrimitive.Trigger asChild>
            <Button variant="outline" size="icon" aria-label={menuLabel}>
              <Menu aria-hidden="true" />
            </Button>
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay
              className="fixed inset-0 z-50 bg-scrim lg:hidden motion-reduce:transition-none"
              aria-hidden="true"
            />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                if (!isDesktopRef.current) return;
                event.preventDefault();
                const firstNavLink =
                  desktopSidebarRef.current?.querySelector<HTMLElement>('nav a[href]');
                (firstNavLink ?? desktopSidebarRef.current)?.focus();
              }}
              className="fixed inset-y-0 left-0 z-50 w-[min(20rem,85vw)] overflow-y-auto border-r border-sidebar-border bg-surface-sidebar text-sidebar-fg shadow-xl focus:outline-none lg:hidden motion-reduce:transition-none"
            >
              <DialogPrimitive.Title className="sr-only">{navLabel}</DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label={closeMenuLabel}
                className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-control text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-accent"
              >
                <X aria-hidden="true" className="size-4" />
              </DialogPrimitive.Close>
              <SidebarBody {...bodyProps} onNavigate={() => setMenuOpen(false)} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
        <div className="flex flex-col gap-1">
          {brand ?? <BrandMark />}
          {roleLabel ? (
            <span className="pl-10 text-caption font-medium text-sidebar-muted">{roleLabel}</span>
          ) : null}
        </div>
      </header>

      <main id={mainId} tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
        <div className="mx-auto w-full max-w-(--content-max-width) space-y-6 p-4 lg:p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
