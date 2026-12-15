import { UserRound } from 'lucide-react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../design-system';
import type { PacienteDetalle } from '../../api/pacientes';
import { CasosDelPaciente } from './CasosDelPaciente';
import { formatearFecha } from './formato';

interface DialogoDetallePacienteProps {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  cargando: boolean;
  error: string | null;
  paciente: PacienteDetalle | null;
  onReintentar: () => void;
}

/** Inspector lateral de solo lectura con el detalle real del paciente y sus casos. */
export function DialogoDetallePaciente({
  abierto,
  onAbiertoChange,
  cargando,
  error,
  paciente,
  onReintentar,
}: DialogoDetallePacienteProps) {
  return (
    <Dialog
      open={abierto}
      onOpenChange={onAbiertoChange}
      side="right"
      className="sm:max-w-lg"
      title="Detalle del paciente"
      description="Información del paciente y sus casos asociados."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary">Cerrar</Button>
          </DialogClose>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {cargando ? (
          <div className="flex items-center justify-center py-6">
            <Spinner aria-label="Cargando detalle" />
          </div>
        ) : error ? (
          <div className="flex flex-col gap-3">
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
            <Button variant="secondary" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        ) : paciente ? (
          <>
            <div className="flex items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-card bg-selection text-selection-foreground">
                <UserRound aria-hidden="true" className="size-6" />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-2xl font-semibold text-foreground">{paciente.codigo}</p>
                <p className="text-sm text-muted-foreground">
                  {paciente.archivado_en != null ? 'Archivado' : 'Activo'}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <dt className="text-small text-muted-foreground">Fecha de alta</dt>
                <dd className="text-sm text-foreground">{formatearFecha(paciente.creado_en)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-small text-muted-foreground">Casos</dt>
                <dd className="text-sm text-foreground">{paciente.total_casos}</dd>
              </div>
            </dl>
            <section className="flex flex-col gap-3 border-t border-border-subtle pt-4">
              <h3 className="text-base font-semibold text-foreground">Casos clínicos</h3>
              <CasosDelPaciente
                casos={paciente.casos}
                puedeAnalizar={paciente.archivado_en == null}
                onNavegar={() => onAbiertoChange(false)}
              />
            </section>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
