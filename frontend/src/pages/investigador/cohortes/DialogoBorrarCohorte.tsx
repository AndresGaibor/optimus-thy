import type { CohorteInvestigacion } from '../../../api/cohortes';
import { Button } from '../../../design-system/components/atoms/Button';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { Dialog, DialogClose } from '../../../design-system/components/organisms/Dialog';

export interface DialogoBorrarCohorteProps {
  cohorte: CohorteInvestigacion | null;
  borrando: boolean;
  error: string | null;
  onCerrar: () => void;
  onConfirmar: () => void;
}

/** Confirmación propia de la app para borrar el criterio guardado. */
export function DialogoBorrarCohorte({
  cohorte,
  borrando,
  error,
  onCerrar,
  onConfirmar,
}: DialogoBorrarCohorteProps) {
  return (
    <Dialog
      open={cohorte !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      size="default"
      title="Borrar cohorte"
      description={cohorte ? `Se eliminará «${cohorte.nombre}».` : undefined}
      closeDisabled={borrando}
      footer={
        <>
          <DialogClose asChild>
            <Button variant="secondary" disabled={borrando}>
              Cancelar
            </Button>
          </DialogClose>
          <Button variant="destructive" loading={borrando} onClick={onConfirmar}>
            Borrar cohorte
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-foreground">
          La cohorte es solo un criterio guardado. Los casos y las decisiones clínicas no se
          modifican.
        </p>
        {error ? (
          <Callout tone="danger" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
