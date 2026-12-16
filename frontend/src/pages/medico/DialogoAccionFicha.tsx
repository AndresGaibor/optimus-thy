import { Button, Callout, Dialog, DialogClose } from '../../design-system';
import type { AccionFicha } from './useEstadoFicha';

const TITULO: Record<AccionFicha, string> = {
  cerrar: 'Cerrar ficha clínica',
  reabrir: 'Reabrir ficha clínica',
};
const CONFIRMAR: Record<AccionFicha, string> = {
  cerrar: 'Confirmar cierre',
  reabrir: 'Confirmar reapertura',
};
const CONSECUENCIA: Record<AccionFicha, string> = {
  cerrar:
    'Mientras la ficha esté cerrada no se podrán registrar cambios. Podrás reabrirla si hace falta corregir algo.',
  reabrir: 'Al reabrirla vuelven a permitirse cambios y queda constancia de quién lo hizo.',
};

interface DialogoAccionFichaProps {
  accion: AccionFicha | null;
  codigoCaso: string;
  estadoVisible: string;
  errorAccion: string | null;
  errorGuardado: string | null;
  procesando: boolean;
  dirty: boolean;
  onOpenChange: (abierto: boolean) => void;
  onConfirmar: () => void;
  onGuardarYCerrar: () => void;
  onDescartarYCerrar: () => void;
}

/** Confirmación de cierre o reapertura de ficha, incluida la resolución de borrador sucio. */
export function DialogoAccionFicha({
  accion,
  codigoCaso,
  estadoVisible,
  errorAccion,
  errorGuardado,
  procesando,
  dirty,
  onOpenChange,
  onConfirmar,
  onGuardarYCerrar,
  onDescartarYCerrar,
}: DialogoAccionFichaProps) {
  const cierreSucia = accion === 'cerrar' && dirty;
  return (
    <Dialog
      open={accion !== null}
      onOpenChange={(abierto) => {
        if (!abierto && !procesando) onOpenChange(false);
      }}
      title={accion ? TITULO[accion] : ''}
      description={
        cierreSucia
          ? 'La ficha tiene cambios sin guardar. Guarda y cierra, descártalos y cierra, o continúa editando.'
          : accion
            ? CONSECUENCIA[accion]
            : undefined
      }
      footer={
        cierreSucia ? (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary" disabled={procesando}>
                Cancelar
              </Button>
            </DialogClose>
            <Button variant="secondary" onClick={onDescartarYCerrar} loading={procesando}>
              Descartar cambios y cerrar
            </Button>
            <Button onClick={onGuardarYCerrar} loading={procesando}>
              Guardar y cerrar
            </Button>
          </div>
        ) : (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary" disabled={procesando}>
                Cancelar
              </Button>
            </DialogClose>
            <Button onClick={onConfirmar} loading={procesando}>
              {accion ? CONFIRMAR[accion] : ''}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {errorAccion ? (
          <Callout tone="danger" role="alert">
            {errorAccion}
          </Callout>
        ) : null}
        {errorGuardado && cierreSucia ? (
          <Callout tone="danger" role="alert">
            {errorGuardado}
          </Callout>
        ) : null}
        <dl className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <dt className="text-small text-muted-foreground">Caso</dt>
            <dd className="text-sm font-medium text-foreground">{codigoCaso}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-small text-muted-foreground">Estado actual</dt>
            <dd className="text-sm text-foreground">{estadoVisible}</dd>
          </div>
        </dl>
      </div>
    </Dialog>
  );
}
