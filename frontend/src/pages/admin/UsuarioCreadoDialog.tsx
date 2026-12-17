import { Check } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { UsuarioCreado } from '../../api/usuarios';
import { AuthPasswordInput } from '../AuthPasswordInput';
import { Button, Dialog, DialogClose, Field } from '../../design-system';

interface UsuarioCreadoDialogProps {
  usuario: UsuarioCreado | null;
  onClose: () => void;
}

/**
 * ## Cuándo usarlo
 * Inmediatamente después de crear un usuario, para entregar su contraseña temporal una sola vez.
 * ## Cuándo no usarlo
 * Para editar usuarios ni para mostrar contraseñas ya guardadas.
 * ## Anatomía
 * Cuenta creada, contraseña temporal con visibilidad y copia, y acción para cerrar.
 * ## Accesibilidad
 * Usa el diálogo accesible del sistema; la contraseña puede mostrarse y copiarse por teclado.
 * ## Responsive
 * Ocupa el ancho disponible del diálogo y apila sus elementos.
 */
export function UsuarioCreadoDialog({ usuario, onClose }: UsuarioCreadoDialogProps) {
  const [copiada, setCopiada] = useState(false);

  const copiar = useCallback(async () => {
    if (!usuario) {
      return;
    }
    try {
      await navigator.clipboard.writeText(usuario.password_temporal);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  }, [usuario]);

  return (
    <Dialog
      open={usuario !== null}
      onOpenChange={(abierto) => {
        if (!abierto) {
          setCopiada(false);
          onClose();
        }
      }}
      title="Usuario creado"
      description="Guarda esta contraseña temporal y entrégasela al usuario. No se volverá a mostrar."
      footer={
        <div className="flex w-full justify-end">
          <DialogClose asChild>
            <Button variant="secondary">Entendido</Button>
          </DialogClose>
        </div>
      }
    >
      {usuario ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Cuenta: <span className="font-medium">{usuario.correo}</span>
          </p>
          <Field label="Contraseña temporal" required>
            <AuthPasswordInput value={usuario.password_temporal} readOnly autoComplete="off" />
          </Field>
          <p className="text-sm text-muted-foreground">
            La primera vez que inicie sesión deberá establecer una contraseña nueva.
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={() => void copiar()}>
              {copiada ? (
                <>
                  <Check aria-hidden="true" className="size-4" />
                  Contraseña copiada
                </>
              ) : (
                'Copiar contraseña'
              )}
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
