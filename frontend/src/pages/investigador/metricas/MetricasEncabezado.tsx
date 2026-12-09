import type { ModeloMetricas } from '../../../api/metricas';
import { Button } from '../../../design-system/components/atoms/Button';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { PageHeader } from '../../../design-system/components/molecules/PageHeader';
import { FiltrosMetricas } from './FiltrosMetricas';
import type { FiltrosMetricas as Filtros } from './compartidos';

export interface MetricasEncabezadoProps {
  filtros: Filtros;
  nombreCohorte: string;
  modelos: ModeloMetricas[];
  rangoInvalido: boolean;
  error: string | null;
  onCambio: (filtros: Filtros) => void;
  onQuitarCohorte: () => void;
  onReintentar: () => void;
}

/** Cabecera de métricas: alcance, cohorte aplicada, filtros y errores. */
export function MetricasEncabezado({
  filtros,
  nombreCohorte,
  modelos,
  rangoInvalido,
  error,
  onCambio,
  onQuitarCohorte,
  onReintentar,
}: MetricasEncabezadoProps) {
  return (
    <>
      <PageHeader title="Métricas de investigación" />

      <Callout tone="info" title="La referencia es la decisión médica registrada">
        Estas métricas describen decisiones médicas registradas, no exactitud diagnóstica. ROC y AUC
        requieren una referencia independiente validada.
      </Callout>

      {filtros.cohorte_id ? (
        <Callout tone="info" title="Cohorte aplicada">
          <p className="font-medium text-foreground">{nombreCohorte || 'Cohorte seleccionada'}</p>
          <p>
            El agregado se limita a los casos de esta cohorte. Los filtros de fecha y modelo se
            aplican sobre ese conjunto.
          </p>
          <div className="mt-2">
            <Button variant="secondary" size="sm" onClick={onQuitarCohorte}>
              Quitar cohorte
            </Button>
          </div>
        </Callout>
      ) : null}

      <FiltrosMetricas
        filtros={filtros}
        modelos={modelos}
        rangoInvalido={rangoInvalido}
        onCambio={onCambio}
      />

      {rangoInvalido ? (
        <Callout tone="warning" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </Callout>
      ) : null}

      {error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar las métricas">
          {error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}
    </>
  );
}
