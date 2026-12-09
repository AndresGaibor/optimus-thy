import type { Inferencia } from '../../../api/resultados';
import { Button, Callout } from '../../../design-system';
import { partesFechaHora } from '../resultadosFormato';

/** Acceso explícito al último resultado sin seleccionar silenciosamente otra imagen. */
export function AvisoUltimoResultado({
  resultado,
  onSeleccionar,
}: {
  resultado: Inferencia;
  onSeleccionar: () => void;
}) {
  return (
    <Callout tone="info" role="status">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>Último resultado: {partesFechaHora(resultado.creado_en).completa}.</span>
        <Button size="sm" variant="outline" onClick={onSeleccionar}>
          Ver último resultado
        </Button>
      </div>
    </Callout>
  );
}
