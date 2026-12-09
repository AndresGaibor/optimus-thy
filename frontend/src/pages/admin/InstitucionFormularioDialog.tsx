import { useEffect, useRef } from 'react';
import { Button, Callout, Dialog, DialogClose, Field, Input } from '../../design-system';
import type { InstitucionAdmin } from '../../api/instituciones';

export interface FormularioInstitucion {
  nombre: string;
  codigo: string;
}

export interface InstitucionFormularioDialogProps {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  editando: InstitucionAdmin | null;
  formulario: FormularioInstitucion;
  onFormulario: (formulario: FormularioInstitucion) => void;
  errores: Record<string, string>;
  errorFormulario: string | null;
  guardando: boolean;
  onGuardar: () => void;
}

/** Diálogo de alta y edición de una institución. */
export function InstitucionFormularioDialog({
  abierto,
  onAbiertoChange,
  editando,
  formulario,
  onFormulario,
  errores,
  errorFormulario,
  guardando,
  onGuardar,
}: InstitucionFormularioDialogProps) {
  const formularioRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!abierto || (!errores.nombre && !errores.codigo)) return;
    formularioRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [abierto, errores]);

  return (
    <Dialog
      open={abierto}
      onOpenChange={onAbiertoChange}
      title={editando ? 'Editar institución' : 'Nueva institución'}
      description="Define el nombre y el código legible de la institución."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary">Cancelar</Button>
          </DialogClose>
          <Button type="submit" form="formulario-institucion" loading={guardando}>
            {editando ? 'Guardar cambios' : 'Crear'}
          </Button>
        </div>
      }
    >
      <form
        ref={formularioRef}
        id="formulario-institucion"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          if (!guardando) onGuardar();
        }}
      >
        {errorFormulario ? (
          <Callout tone="danger" role="alert">
            <p>{errorFormulario}</p>
          </Callout>
        ) : null}
        <Field
          label="Nombre"
          required
          hint="Nombre completo que verán los usuarios."
          error={errores.nombre}
        >
          <Input
            name="nombre"
            autoComplete="organization"
            value={formulario.nombre}
            disabled={guardando}
            onChange={(evento) => onFormulario({ ...formulario, nombre: evento.target.value })}
          />
        </Field>
        <Field
          label="Código"
          required
          hint="Identificador corto y único, por ejemplo HOSP-CEN."
          error={errores.codigo}
        >
          <Input
            name="codigo"
            autoComplete="off"
            value={formulario.codigo}
            disabled={guardando}
            onChange={(evento) => onFormulario({ ...formulario, codigo: evento.target.value })}
          />
        </Field>
      </form>
    </Dialog>
  );
}
