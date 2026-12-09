import type { MetricasModelo } from '../../../api/metricas';
import {
  Card,
  CardContent,
  CardHeader,
  ProbabilityDistribution,
  RocCurve,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import { versionMostrada } from '../../../lib/modelo';
import { etiquetaResultado } from './compartidos';

interface TablaMetricasProps {
  metricas: MetricasModelo;
}

function formatearAcuerdo(acuerdo: number | null): string {
  if (acuerdo === null) return 'No calculable';
  return new Intl.NumberFormat('es-EC', {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(acuerdo);
}

/** Resumen del modelo y conteos de decisiones desglosados por clase inferida. */
export function TablaMetricas({ metricas }: TablaMetricasProps) {
  const { modelo } = metricas;
  const version = versionMostrada(modelo.version);
  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-semibold text-foreground">{modelo.nombre}</h2>
        <p className="text-sm text-muted-foreground">{version}</p>
        <p className="break-all text-xs text-muted-foreground">
          Huella de pesos:{' '}
          <code title={modelo.hash_pesos}>
            {modelo.hash_pesos.length > 16
              ? `${modelo.hash_pesos.slice(0, 16)}…`
              : modelo.hash_pesos}
          </code>
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Table caption={`Desglose por resultado del modelo ${modelo.nombre}`}>
          <TableHeader>
            <TableRow>
              <TableHead>Resultado</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Acepta</TableHead>
              <TableHead>Corrige</TableHead>
              <TableHead>Descarta</TableHead>
              <TableHead>Pendiente</TableHead>
              <TableHead>Acuerdo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="bg-surface-subtle font-semibold">
              <TableHead scope="row">Total del modelo</TableHead>
              <TableCell>{metricas.total.toLocaleString('es-EC')}</TableCell>
              <TableCell>{metricas.acepta.toLocaleString('es-EC')}</TableCell>
              <TableCell>{metricas.corrige.toLocaleString('es-EC')}</TableCell>
              <TableCell>{metricas.descarta.toLocaleString('es-EC')}</TableCell>
              <TableCell>{metricas.pendiente.toLocaleString('es-EC')}</TableCell>
              <TableCell>{formatearAcuerdo(metricas.acuerdo)}</TableCell>
            </TableRow>
            {metricas.por_resultado.map((conteo) => (
              <TableRow key={conteo.resultado}>
                <TableHead scope="row">{etiquetaResultado(conteo.resultado)}</TableHead>
                <TableCell>{conteo.total.toLocaleString('es-EC')}</TableCell>
                <TableCell>{conteo.acepta.toLocaleString('es-EC')}</TableCell>
                <TableCell>{conteo.corrige.toLocaleString('es-EC')}</TableCell>
                <TableCell>{conteo.descarta.toLocaleString('es-EC')}</TableCell>
                <TableCell>{conteo.pendiente.toLocaleString('es-EC')}</TableCell>
                <TableCell aria-label="No aplica al desglose">—</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="text-xs text-muted-foreground">
          El acuerdo es acepta / total; los casos pendientes se incluyen en el denominador.
        </p>
        <div className="grid gap-6 border-t border-border pt-4 lg:grid-cols-2">
          <section aria-labelledby={`roc-${modelo.id}`}>
            <h3 id={`roc-${modelo.id}`} className="mb-2 text-sm font-semibold text-foreground">
              Curva ROC exploratoria
            </h3>
            {metricas.roc.auc !== null ? (
              <RocCurve
                points={metricas.roc.puntos}
                auc={metricas.roc.auc}
                caption={`Sensibilidad frente a falsos positivos · ${modelo.nombre} ${version}`}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Hacen falta referencias benignas y malignas para calcular la curva.
              </p>
            )}
          </section>
          <section aria-labelledby={`distribucion-${modelo.id}`}>
            <h3
              id={`distribucion-${modelo.id}`}
              className="mb-2 text-sm font-semibold text-foreground"
            >
              Distribución de probabilidad
            </h3>
            {metricas.distribucion.some((bin) => bin.negativos + bin.positivos > 0) ? (
              <ProbabilityDistribution
                bins={metricas.distribucion}
                caption={`Probabilidad de malignidad por referencia clínica · ${modelo.nombre} ${version}`}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Hacen falta inferencias benignas o malignas con referencia clínica para graficar la
                distribución.
              </p>
            )}
          </section>
        </div>
        <p className="text-xs text-muted-foreground">
          La curva y la distribución usan la confianza del modelo como probabilidad de la clase
          predicha; excluyen «sin nódulo» y no sustituyen una validación clínica.
        </p>
      </CardContent>
    </Card>
  );
}
