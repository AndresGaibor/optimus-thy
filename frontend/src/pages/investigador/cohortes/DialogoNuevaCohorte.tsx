import type { FiltrosCohorte } from '../../../api/cohortes';
import { Dialog } from '../../../design-system/components/organisms/Dialog';
import { CohorteFormulario } from '../CohorteFormulario';

export interface DialogoNuevaCohorteProps {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  onCrear: (nombre: string, filtros: FiltrosCohorte) => Promise<string | null>;
}

/** Diálogo amplio para definir y guardar una cohorte. */
export function DialogoNuevaCohorte({
  abierto,
  onAbiertoChange,
  onCrear,
}: DialogoNuevaCohorteProps) {
  return (
    <Dialog
      open={abierto}
      onOpenChange={onAbiertoChange}
      size="wide"
      title="Nueva cohorte"
      description="Guarda filtros clínicos reutilizables para consultar métricas agregadas."
    >
      <CohorteFormulario onCrear={onCrear} onCancelar={() => onAbiertoChange(false)} />
    </Dialog>
  );
}
