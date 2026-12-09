import type { MetricasModelo } from '../../../api/metricas';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { RocCurve } from '../../../design-system/components/organisms/RocCurve';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { versionMostrada } from '../../../lib/modelo';
import { estadoRoc } from './calculos';

export interface PanelRocProps {
  metricas: MetricasModelo;
}

/** Curva ROC exploratoria o el motivo por el que la API la oculta. */
export function PanelRoc({ metricas }: PanelRocProps) {
  const { modelo } = metricas;
  const roc = estadoRoc(metricas);
  const version = versionMostrada(modelo.version);

  return (
    <section aria-labelledby={`roc-${modelo.id}`} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`roc-${modelo.id}`} className="text-sm font-semibold text-foreground">
          Curva ROC exploratoria
        </h3>
        <Badge tone={roc.tono}>{roc.texto}</Badge>
      </div>
      {metricas.roc_motivo ? (
        <Callout tone="info" title="ROC y AUC ocultas">
          {metricas.roc_motivo}
        </Callout>
      ) : metricas.roc.auc !== null && metricas.roc.puntos.length > 0 ? (
        <RocCurve
          points={metricas.roc.puntos}
          auc={metricas.roc.auc}
          caption={`Sensibilidad frente a falsos positivos · ${modelo.nombre} ${version}`}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{roc.detalle}</p>
      )}
    </section>
  );
}
