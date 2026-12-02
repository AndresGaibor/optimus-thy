import { Button, Callout, Dialog, DialogClose, Field, Input } from '../../design-system';
import type { ErroresAltaPaciente, FormularioAltaPaciente } from './altaPaciente';

export interface DialogoAltaPacienteProps {
  abierto: boolean;
  guardando: boolean;
  formulario: FormularioAltaPaciente;
  errores: ErroresAltaPaciente;
  error: string | null;
  duplicado: boolean;
  onCambiar: (campo: keyof FormularioAltaPaciente, valor: string) => void;
  onCerrar: () => void;
  onGuardar: () => void;
  onConfirmarDuplicado: () => void;
}

/** Diálogo de alta con identificación mínima y confirmación explícita de duplicados. */
export function DialogoAltaPaciente({
  abierto,
  guardando,
  formulario,
  errores,
  error,
  duplicado,
  onCambiar,
  onCerrar,
  onGuardar,
  onConfirmarDuplicado,
}: DialogoAltaPacienteProps) {
  const hoy = new Date();
  const maximo = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(
    hoy.getDate(),
  ).padStart(2, '0')}`;

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente && !guardando) onCerrar();
      }}
      size="default"
      className="max-w-xl"
      title="Nuevo paciente"
      description="Introduce los datos necesarios para registrar al paciente."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary" disabled={guardando}>
              Cancelar
            </Button>
          </DialogClose>
          {duplicado ? (
            <Button onClick={onConfirmarDuplicado} disabled={guardando}>
              {guardando ? 'Registrando…' : 'Registrar igualmente'}
            </Button>
          ) : (
            <Button type="submit" form="form-alta-paciente" disabled={guardando}>
              {guardando ? 'Registrando…' : 'Registrar paciente'}
            </Button>
          )}
        </div>
      }
    >
      <form
        id="form-alta-paciente"
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          onGuardar();
        }}
        noValidate
      >
        <h3 className="text-base font-semibold text-foreground">Identificación</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombres" required error={errores.nombres}>
            <Input
              value={formulario.nombres}
              onChange={(evento) => onCambiar('nombres', evento.target.value)}
              disabled={guardando}
              autoComplete="off"
            />
          </Field>
          <Field label="Apellidos" required error={errores.apellidos}>
            <Input
              value={formulario.apellidos}
              onChange={(evento) => onCambiar('apellidos', evento.target.value)}
              disabled={guardando}
              autoComplete="off"
            />
          </Field>
          <Field label="Documento" required error={errores.documento}>
            <Input
              value={formulario.documento}
              onChange={(evento) => onCambiar('documento', evento.target.value)}
              disabled={guardando}
              autoComplete="off"
            />
          </Field>
          <Field label="Fecha de nacimiento" required error={errores.fecha_nacimiento}>
            <Input
              type="date"
              min="1900-01-01"
              max={maximo}
              value={formulario.fecha_nacimiento}
              onChange={(evento) => onCambiar('fecha_nacimiento', evento.target.value)}
              disabled={guardando}
            />
          </Field>
        </div>
        <p className="text-small text-muted-foreground">
          El listado de pacientes utilizará un código interno en lugar de estos datos de
          identificación.
        </p>
        {error ? (
          <Callout
            tone={duplicado ? 'warning' : 'danger'}
            role="alert"
            title={duplicado ? 'Posible duplicado' : undefined}
          >
            {error}
          </Callout>
        ) : null}
      </form>
    </Dialog>
  );
}
