import type { MetricasModelo, ModeloMetricas } from '../../../api/metricas';
import {
  Card,
  CardContent,
  CardHeader,
  MetricCard,
  MetricStrip,
  ProbabilityDistribution,
  Progress,
  Select,
} from '../../../design-system';
import { Field } from '../../../design-system/components/molecules/Field';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero, formatearPorcentaje } from '../formato';
import { MatrizDecisiones } from './MatrizDecisiones';
import { PanelRoc } from './PanelRoc';
import { TablaMetricas } from './TablaMetricas';
import { denominador, porcentajeDe, resumenDe, unidadMuestra } from './calculos';

export interface DetalleModeloProps {
  metricas: MetricasModelo;
  modelos: ModeloMetricas[];
  onSeleccionar: (id: string) => void;
}

/** Panel comparativo de un modelo: decisiones, muestra, ROC y matriz. */
export function DetalleModelo({ metricas, modelos, onSeleccionar }: DetalleModeloProps) {
  const { modelo } = metricas;
  const muestra = metricas.muestra;
  const version = versionMostrada(modelo.version);
  const resumen = resumenDe([metricas]);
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
      <CardHeader className="space-y-4">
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
        {muestra ? (
          <p className="text-sm text-muted-foreground">
            Unidad: {unidadMuestra(muestra.unidad)} · muestra de {formatearNumero(muestra.total)}{' '}
            inferencias ({formatearNumero(muestra.positivos)} positivas,{' '}
            {formatearNumero(muestra.negativos)} negativas, {formatearNumero(muestra.excluidos)}{' '}
            excluidas) · referencia: decisión médica.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Muestra no declarada por el servidor; los denominadores de las tablas siguen siendo las
            inferencias del período.
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        <MetricStrip label={`Indicadores de ${modelo.nombre}`}>
          <MetricCard
            label="Predicciones"
            value={formatearNumero(resumen.total)}
            detail="inferencias en el período"
          />
          <MetricCard
            label="Revisadas"
            value={formatearNumero(resumen.revisadas)}
            detail={denominador(resumen.revisadas, resumen.total)}
          />
          <MetricCard
            label="Cobertura"
            value={formatearPorcentaje(resumen.cobertura)}
            detail={`${formatearNumero(resumen.revisadas)} de ${formatearNumero(resumen.total)} revisadas`}
          />
          <MetricCard
            label="Aceptación"
            value={formatearPorcentaje(resumen.aceptacion)}
            detail={`${formatearNumero(resumen.acepta)} de ${formatearNumero(resumen.revisadas)} revisadas`}
          />
          <MetricCard
            label="Acuerdo"
            value={formatearPorcentaje(resumen.acuerdo)}
            detail={`${formatearNumero(resumen.acepta)} de ${formatearNumero(resumen.total)} inferencias`}
          />
        </MetricStrip>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby={`revision-${modelo.id}`} className="space-y-3">
            <div>
              <h3 id={`revision-${modelo.id}`} className="text-sm font-semibold text-foreground">
                Estado de revisión
              </h3>
              <p className="text-xs text-muted-foreground">
                Denominador: {formatearNumero(metricas.total)} inferencias ·{' '}
                {formatearNumero(resumen.revisadas)} revisadas.
              </p>
            </div>
            <ul className="space-y-3">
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

          <section aria-labelledby={`distribucion-${modelo.id}`} className="space-y-2">
            <h3 id={`distribucion-${modelo.id}`} className="text-sm font-semibold text-foreground">
              Distribución de probabilidad
            </h3>
            {hayDistribucion ? (
              <>
                <ProbabilityDistribution
                  bins={metricas.distribucion}
                  caption={`Puntuaciones válidas por referencia registrada · ${modelo.nombre} ${version}`}
                />
                <p className="text-xs text-muted-foreground">
                  Solo puntuaciones válidas: inferencias benignas o malignas con decisión
                  concluyente. La unidad es la inferencia y su puntuación es la probabilidad máxima
                  de malignidad entre los nódulos detectados
                  {muestra ? `; el total de la muestra es ${formatearNumero(muestra.total)}.` : '.'}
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

        <TablaMetricas metricas={metricas} />

        <div className="grid gap-6 lg:grid-cols-2">
          <PanelRoc metricas={metricas} />
          <MatrizDecisiones metricas={metricas} />
        </div>
      </CardContent>
    </Card>
  );
}
