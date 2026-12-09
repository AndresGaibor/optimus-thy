import type { MetricasModelo, ModeloMetricas } from '../../../api/metricas';
import {
  Card,
  CardContent,
  CardHeader,
  ProbabilityDistribution,
  Progress,
  Select,
} from '../../../design-system';
import { Field } from '../../../design-system/components/molecules/Field';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero } from '../formato';
import { MatrizDecisiones } from './MatrizDecisiones';
import { porcentajeDe, resumenDe, unidadMuestra } from './calculos';

export interface DetalleModeloProps {
  metricas: MetricasModelo;
  modelos: ModeloMetricas[];
  onSeleccionar: (id: string) => void;
}

/** Detalle de un modelo: composición de la revisión, matriz, exclusiones y distribución. */
export function DetalleModelo({ metricas, modelos, onSeleccionar }: DetalleModeloProps) {
  const { modelo, muestra } = metricas;
  const version = versionMostrada(modelo.version);
  const resumen = resumenDe([metricas]);
  const validas = muestra.positivos + muestra.negativos;
  const hayDistribucion = metricas.distribucion.some((bin) => bin.negativos + bin.positivos > 0);
  const opciones = modelos.length > 0 ? modelos : [modelo];

  const estados = [
    { etiqueta: 'Aceptadas', valor: metricas.acepta, tono: 'success' as const },
    { etiqueta: 'Corregidas', valor: metricas.corrige, tono: 'warning' as const },
    { etiqueta: 'Descartadas', valor: metricas.descarta, tono: 'danger' as const },
    { etiqueta: 'Pendientes', valor: metricas.pendiente, tono: 'neutral' as const },
  ];

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">{modelo.nombre}</h2>
            <p className="text-sm text-muted-foreground">
              <span>{version}</span> · huella{' '}
              <code className="break-all font-mono text-xs">
                {modelo.hash_pesos.length > 16
                  ? `${modelo.hash_pesos.slice(0, 16)}…`
                  : modelo.hash_pesos}
              </code>
            </p>
          </div>
          <Field label="Modelo en detalle" className="w-full sm:w-64">
            <Select value={modelo.id} onChange={(evento) => onSeleccionar(evento.target.value)}>
              {opciones.map((opcion) => (
                <option key={opcion.id} value={opcion.id}>
                  {opcion.nombre} {versionMostrada(opcion.version)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="text-sm text-muted-foreground">
          Unidad: {unidadMuestra(muestra.unidad)} · {formatearNumero(resumen.total)} inferencias en
          el período · muestra de {formatearNumero(muestra.total)} benignas o malignas (
          {formatearNumero(muestra.positivos)} positivas, {formatearNumero(muestra.negativos)}{' '}
          negativas, {formatearNumero(muestra.excluidos)} excluidas) · referencia: decisión médica
          registrada.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <section aria-labelledby={`composicion-${modelo.id}`} className="space-y-3">
          <div>
            <h3 id={`composicion-${modelo.id}`} className="text-sm font-semibold text-foreground">
              Composición de la revisión
            </h3>
            <p className="text-xs text-muted-foreground">
              Denominador: {formatearNumero(metricas.total)} inferencias ·{' '}
              {formatearNumero(resumen.revisadas)} revisadas.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {estados.map((estado) => (
              <li key={estado.etiqueta} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span>{estado.etiqueta}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatearNumero(estado.valor)} · {porcentajeDe(estado.valor, metricas.total)}
                  </span>
                </div>
                <Progress
                  label={`${estado.etiqueta}: ${formatearNumero(estado.valor)} de ${formatearNumero(metricas.total)}`}
                  value={estado.valor}
                  max={Math.max(metricas.total, 1)}
                  tone={estado.tono}
                />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby={`exclusiones-${modelo.id}`} className="space-y-1">
          <h3 id={`exclusiones-${modelo.id}`} className="text-sm font-semibold text-foreground">
            Exclusiones de las visualizaciones
          </h3>
          <p className="text-sm text-muted-foreground">
            De {formatearNumero(muestra.total)} inferencias benignas o malignas,{' '}
            {formatearNumero(validas)} tienen referencia concluyente y puntuación de malignidad;{' '}
            {formatearNumero(muestra.excluidos)} quedan excluidas de la distribución de
            probabilidad. Los casos sin nódulo no forman parte de esta muestra.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <MatrizDecisiones metricas={metricas} />

          <section aria-labelledby={`distribucion-${modelo.id}`} className="space-y-2">
            <h3 id={`distribucion-${modelo.id}`} className="text-sm font-semibold text-foreground">
              Distribuciones válidas
            </h3>
            {hayDistribucion ? (
              <>
                <ProbabilityDistribution
                  bins={metricas.distribucion}
                  caption={`Puntuaciones válidas por referencia registrada · ${modelo.nombre} ${version}`}
                />
                <p className="text-xs text-muted-foreground">
                  Solo inferencias benignas o malignas con decisión concluyente y probabilidad de
                  malignidad. La puntuación es la probabilidad máxima entre los nódulos detectados;
                  válidas: {formatearNumero(validas)} de {formatearNumero(muestra.total)}.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Hacen falta inferencias benignas o malignas con referencia concluyente para graficar
                la distribución.
              </p>
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
