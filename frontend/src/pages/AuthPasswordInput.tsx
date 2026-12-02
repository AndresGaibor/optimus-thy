import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, Input, type InputProps } from '../design-system';
import { cn } from '../design-system/lib/cn';

export type AuthPasswordInputProps = Omit<InputProps, 'type'>;

/**
 * Campo de contraseña con visibilidad alternable.
 *
 * ## Cuándo usarlo
 * En los formularios de acceso y restablecimiento, donde el usuario necesita comprobar lo escrito.
 * ## Cuándo no usarlo
 * No lo uses para datos que no sean contraseñas ni para sustituir el `Input` general.
 * ## Anatomía
 * `Input` con relleno derecho y un botón de icono que alterna entre mostrar y ocultar.
 * ## Accesibilidad
 * El botón es nativo, tiene nombre accesible, conserva el foco y no envía el formulario. El valor
 * de la contraseña no se guarda fuera del propio control.
 * ## Responsive
 * Ocupa el ancho disponible y mantiene un área interactiva de 40 px también en móvil.
 */
export function AuthPasswordInput({ className, ...props }: AuthPasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const alternar = () => {
    const inicio = entrada.current?.selectionStart ?? null;
    const fin = entrada.current?.selectionEnd ?? null;
    setVisible((valor) => !valor);
    requestAnimationFrame(() => {
      const control = entrada.current;
      if (!control) return;
      control.focus();
      if (inicio !== null && fin !== null) control.setSelectionRange(inicio, fin);
    });
  };

  return (
    <div className="relative">
      <Input
        {...props}
        ref={entrada}
        type={visible ? 'text' : 'password'}
        className={cn('pr-12', className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-1 top-1/2 size-10 -translate-y-1/2 text-muted-foreground"
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={visible}
        onMouseDown={(evento) => evento.preventDefault()}
        onClick={alternar}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
