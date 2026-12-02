import { useId } from 'react';
import { Input } from '../../../design-system';
import { MAX_AJUSTE, MIN_AJUSTE, PASO_AJUSTE } from './useVistaEcografia';

export interface ControlesVistaProps {
  /** Brillo en porcentaje; 100 deja la vista como está. */
  brillo: number;
  /** Contraste en porcentaje; 100 deja la vista como está. */
  contraste: number;
  /** Cambia el brillo solo en la vista. */
  onBrilloChange: (brillo: number) => void;
  /** Cambia el contraste solo en la vista. */
  onContrasteChange: (contraste: number) => void;
}

/** Ajustes de presentación del visor; nunca modifican la imagen almacenada. */
export function ControlesVista({
  brillo,
  contraste,
  onBrilloChange,
  onContrasteChange,
}: ControlesVistaProps) {
  const brilloId = useId();
  const contrasteId = useId();

  return (
    <section className="flex flex-col gap-3" aria-labelledby={`${brilloId}-titulo`}>
      <h3 id={`${brilloId}-titulo`} className="visor-inspector-title">
        Ajustes de visualización
      </h3>
      <div className="flex flex-col gap-2">
        <label htmlFor={brilloId} className="visor-label">
          <span>Brillo</span>
          <span className="tabular-nums">{brillo} %</span>
        </label>
        <Input
          id={brilloId}
          type="range"
          min={MIN_AJUSTE}
          max={MAX_AJUSTE}
          step={PASO_AJUSTE}
          value={brillo}
          className="visor-range"
          onChange={(event) => onBrilloChange(Number(event.target.value))}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={contrasteId} className="visor-label">
          <span>Contraste</span>
          <span className="tabular-nums">{contraste} %</span>
        </label>
        <Input
          id={contrasteId}
          type="range"
          min={MIN_AJUSTE}
          max={MAX_AJUSTE}
          step={PASO_AJUSTE}
          value={contraste}
          className="visor-range"
          onChange={(event) => onContrasteChange(Number(event.target.value))}
        />
      </div>
    </section>
  );
}
