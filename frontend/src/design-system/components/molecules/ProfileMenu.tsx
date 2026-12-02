import { Check, ChevronUp, LogOut } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { ROLE_LABELS, type RoleKey } from '../../tones';

/** Área de trabajo disponible en el menú de perfil. */
export interface ProfileMenuOption {
  /** Área de trabajo; coincide con el rol de la sesión. */
  value: RoleKey;
  /** Etiqueta visible del área. */
  label: string;
}

export interface ProfileMenuProps {
  /** Nombre completo de la cuenta; se muestran sus iniciales en el avatar. */
  nombre: string;
  /** Rol activo que se muestra y se marca en el panel. */
  rolActivo: RoleKey;
  /** Áreas disponibles para la cuenta (incluye la activa). */
  opciones: ProfileMenuOption[];
  /** Cambia el área de trabajo; la aplicación valida permisos en el servidor. */
  onCambiarRol: (valor: RoleKey) => void | Promise<void>;
  /** Cierra la sesión. */
  onCerrarSesion: () => void | Promise<void>;
  /** Título del selector dentro del panel. */
  etiquetaCambio?: string;
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const letras = partes.slice(0, 2).map((parte) => parte[0] ?? '');
  return letras.join('').toUpperCase();
}

/**
 * Control de perfil de la barra lateral con el cambio de área y el cierre de sesión.
 *
 * ## Cuándo usarlo
 * Para mostrar la cuenta y cambiar de área de trabajo en un marco autenticado, sin competir con la navegación principal.
 * ## Cuándo no usarlo
 * No lo uses para asignar permisos ni como menú de administración de usuarios; el rol activo lo valida el servidor.
 * ## Anatomía
 * - Fila compacta: avatar con iniciales, nombre, rol activo como texto secundario y chevron.
 * - Panel emergente: título, opciones de área con marca de selección y acción de cerrar sesión.
 * ## Accesibilidad
 * El disparador anuncia `aria-expanded` y controla el panel con `aria-controls`; cada área expone `aria-pressed`. Al abrir, el foco permanece en el disparador y Tab entra al panel; Escape cierra y devuelve el foco al disparador. Los íconos son decorativos.
 * ## Responsive
 * La fila ocupa el ancho de la barra (36 px de alto). En móvil vive dentro del panel de navegación modal y mantiene las mismas acciones.
 */
export function ProfileMenu({
  nombre,
  rolActivo,
  opciones,
  onCambiarRol,
  onCerrarSesion,
  etiquetaCambio = 'Área de trabajo',
}: ProfileMenuProps) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const tituloId = useId();

  useEffect(() => {
    if (!abierto) return;

    const alPulsarFuera = (evento: PointerEvent) => {
      if (!contenedorRef.current?.contains(evento.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', alPulsarFuera);
    return () => document.removeEventListener('pointerdown', alPulsarFuera);
  }, [abierto]);

  const cerrar = (devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) disparadorRef.current?.focus();
  };

  return (
    <div
      ref={contenedorRef}
      className="relative"
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && abierto) {
          evento.stopPropagation();
          cerrar(true);
        }
      }}
    >
      <button
        ref={disparadorRef}
        type="button"
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((previo) => !previo)}
        className="flex min-h-13 w-full items-center gap-2 rounded-control px-2 py-2 text-left transition-colors hover:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-selection text-caption font-medium text-selection-foreground"
          aria-hidden="true"
        >
          {iniciales(nombre)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-small font-medium text-foreground" title={nombre}>
            {nombre}
          </span>
          <span className="truncate text-caption text-muted-foreground">
            {ROLE_LABELS[rolActivo]}
          </span>
        </span>
        <ChevronUp
          aria-hidden="true"
          className={cn(
            'ml-auto size-4 shrink-0 text-muted-foreground transition-transform',
            abierto ? 'rotate-0' : 'rotate-180',
          )}
        />
      </button>

      {abierto ? (
        <div
          ref={panelRef}
          id={panelId}
          role="group"
          aria-labelledby={opciones.length > 1 ? tituloId : undefined}
          aria-label={opciones.length > 1 ? undefined : 'Perfil'}
          className="absolute bottom-full left-0 z-40 mb-2 max-h-[min(22rem,70vh)] w-full overflow-y-auto rounded-control border border-border bg-surface p-2 shadow-md"
        >
          {opciones.length > 1 ? (
            <>
              <p id={tituloId} className="px-2 pb-2 text-caption font-medium text-muted-foreground">
                {etiquetaCambio}
              </p>
              <ul className="flex flex-col gap-1">
                {opciones.map((opcion) => {
                  const activa = opcion.value === rolActivo;
                  return (
                    <li key={opcion.value}>
                      <button
                        type="button"
                        aria-pressed={activa}
                        onClick={() => {
                          cerrar(false);
                          if (!activa) void onCambiarRol(opcion.value);
                        }}
                        className={cn(
                          'flex min-h-10 w-full items-center gap-2 rounded-control px-2 text-left text-small font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                          activa
                            ? 'bg-surface-subtle text-foreground'
                            : 'text-foreground hover:bg-border-subtle',
                        )}
                      >
                        <span className="flex-1">{opcion.label}</span>
                        {activa ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="my-2 border-t border-border" />
            </>
          ) : null}
          <button
            type="button"
            onClick={() => {
              cerrar(false);
              void onCerrarSesion();
            }}
            className="flex min-h-10 w-full items-center gap-2 rounded-control px-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-border-subtle hover:text-danger focus-visible:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LogOut aria-hidden="true" className="size-4 shrink-0" />
            Cerrar sesión
          </button>
        </div>
      ) : null}
    </div>
  );
}
