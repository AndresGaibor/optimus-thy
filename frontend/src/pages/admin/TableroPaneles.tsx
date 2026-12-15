import { memo } from 'react';
import type { ActividadTablero } from '../../api/tablero';
import {
  BarSeriesChart,
  ChartDataTable,
  ChartSurface,
  RankedBarList,
  type BarSeriesPoint,
  type RankedBarItem,
} from '../../design-system';
import { etiquetaModulo } from './etiquetas-evento';
import { etiquetaNominal } from './etiquetas-nominales';
import {
  agruparSemanas,
  diaCompleto,
  etiquetaDia,
  etiquetaSemana,
  formatearEntero,
  formatearPorcentaje,
  formatearPromedio,
  maximoDiario,
  rangoCivil,
} from './tablero-datos';

/** Una etiqueta del eje como máximo cada vez que se superan ocho barras. */
const ETIQUETAS_MAXIMAS = 8;

function puntosSerie(actividad: ActividadTablero): {
  puntos: BarSeriesPoint[];
  porSemana: boolean;
} {
  const { periodo, actividad_diaria: diaria } = actividad;
  if (periodo.dias <= 30) {
    return {
      porSemana: false,
      puntos: diaria.map((fila) => ({
        label: etiquetaDia(fila.fecha, periodo.dias),
        tooltipLabel: diaCompleto(fila.fecha),
        ...(fila.fecha === periodo.hasta ? { note: 'Día en curso' } : {}),
        value: fila.total,
      })),
    };
  }
  return {
    porSemana: true,
    puntos: agruparSemanas(diaria).map((semana) => ({
      label: etiquetaSemana(semana),
      tooltipLabel: `${rangoCivil(semana.desde, semana.hasta)}${semana.parcial ? ' (semana parcial)' : ''}`,
      ...(semana.hasta === periodo.hasta ? { note: 'Incluye el día en curso' } : {}),
      value: semana.total,
    })),
  };
}

function PanelSerieBase({ actividad }: { actividad: ActividadTablero }) {
  const { periodo, total_eventos: total, actividad_diaria: diaria } = actividad;
  const { puntos, porSemana } = puntosSerie(actividad);
  const maximo = maximoDiario(diaria);
  const rango = rangoCivil(periodo.desde, periodo.hasta);
  const titulo = porSemana ? 'Eventos por semana' : 'Eventos por día';
  const indicadores = [
    ['Eventos registrados', formatearEntero(total)],
    ['Promedio diario', formatearPromedio(total / periodo.dias)],
    ['Máximo diario', formatearEntero(maximo)],
  ] as const;
  return (
    <BarSeriesChart
      title={titulo}
      viewLabel={`Vista de ${titulo.toLowerCase()}`}
      seriesName="Eventos"
      data={puntos}
      labelEvery={Math.ceil(puntos.length / ETIQUETAS_MAXIMAS)}
      summary={`${rango}. ${formatearEntero(total)} eventos; máximo diario ${formatearEntero(maximo)}.`}
      description={
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          {indicadores.map(([nombre, valor]) => (
            <div key={nombre}>
              <dt className="text-caption">{nombre}</dt>
              <dd className="text-title font-semibold tabular-nums text-foreground">{valor}</dd>
            </div>
          ))}
        </dl>
      }
      {...(porSemana ? { footer: 'Gráfico semanal; la tabla muestra el detalle diario.' } : {})}
      table={
        <ChartDataTable
          caption={`Eventos por día, ${rango}${porSemana ? '. El gráfico agrupa por semana' : ''}`}
          columns={[
            { key: 'fecha', label: 'Fecha' },
            { key: 'eventos', label: 'Eventos', align: 'right' },
          ]}
          rows={diaria.map((fila) => ({
            key: fila.fecha,
            emphasized: fila.fecha === periodo.hasta,
            cells: [
              fila.fecha === periodo.hasta
                ? `${diaCompleto(fila.fecha)} (en curso)`
                : diaCompleto(fila.fecha),
              formatearEntero(fila.total),
            ],
          }))}
        />
      }
    />
  );
}
export const PanelSerie = memo(PanelSerieBase);

function PanelAccionesBase({ actividad }: { actividad: ActividadTablero }) {
  const { actividad: filas, total_tipos_evento: tipos } = actividad;
  const maximo = filas.reduce((mayor, fila) => Math.max(mayor, fila.total), 0);
  const etiquetas = filas.map((fila) => etiquetaNominal(fila.accion));
  const repetidas = (titulo: string) => etiquetas.filter((e) => e.titulo === titulo).length > 1;
  const detalle = (indice: number): string | undefined => {
    const etiqueta = etiquetas[indice];
    if (!etiqueta) return undefined;
    return etiqueta.titulo === 'Acción no reconocida' || repetidas(etiqueta.titulo)
      ? etiqueta.codigo
      : undefined;
  };
  const items: RankedBarItem[] = filas.map((fila, indice) => {
    const codigo = detalle(indice);
    return {
      key: fila.accion,
      label: etiquetas[indice]?.titulo ?? fila.accion,
      ...(codigo ? { detail: codigo } : {}),
      value: formatearEntero(fila.total),
      percent: maximo > 0 ? (fila.total / maximo) * 100 : 0,
    };
  });
  const alcance =
    tipos > filas.length
      ? `${filas.length} de ${formatearEntero(tipos)} tipos de acción`
      : `${formatearEntero(tipos)} ${tipos === 1 ? 'tipo' : 'tipos'} de acción`;
  return (
    <ChartSurface
      title="Acciones frecuentes"
      description={alcance}
      viewLabel="Vista de acciones frecuentes"
      table={
        <ChartDataTable
          caption="Acciones frecuentes del período, ordenadas por eventos"
          columns={[
            { key: 'accion', label: 'Acción' },
            { key: 'eventos', label: 'Eventos', align: 'right' },
          ]}
          rows={filas.map((fila, indice) => ({
            key: fila.accion,
            cells: [
              <span key="accion">
                {etiquetas[indice]?.titulo ?? fila.accion}
                {detalle(indice) ? (
                  <span className="block text-caption text-muted-foreground">
                    {detalle(indice)}
                  </span>
                ) : null}
              </span>,
              formatearEntero(fila.total),
            ],
          }))}
        />
      }
    >
      <RankedBarList label="Acciones frecuentes" items={items} />
    </ChartSurface>
  );
}
export const PanelAcciones = memo(PanelAccionesBase);

function PanelModulosBase({ actividad }: { actividad: ActividadTablero }) {
  const { actividad_modulo: filas, total_eventos: total } = actividad;
  const etiquetas = filas.map((fila) => etiquetaModulo(fila.modulo));
  const items: RankedBarItem[] = filas.map((fila, indice) => {
    const etiqueta = etiquetas[indice];
    return {
      key: fila.modulo,
      label: etiqueta?.titulo ?? fila.modulo,
      ...(etiqueta && !etiqueta.conocido ? { detail: etiqueta.codigo } : {}),
      value: formatearEntero(fila.total),
      secondary: formatearPorcentaje(fila.total, total),
      percent: total > 0 ? (fila.total / total) * 100 : 0,
    };
  });
  return (
    <ChartSurface
      title="Actividad por módulo"
      viewLabel="Vista de actividad por módulo"
      table={
        <ChartDataTable
          caption="Actividad por módulo del período"
          columns={[
            { key: 'modulo', label: 'Módulo' },
            { key: 'eventos', label: 'Eventos', align: 'right' },
            { key: 'porcentaje', label: '% del total', align: 'right' },
          ]}
          rows={filas.map((fila, indice) => ({
            key: fila.modulo,
            cells: [
              etiquetas[indice]?.conocido
                ? etiquetas[indice]?.titulo
                : `${etiquetas[indice]?.titulo ?? fila.modulo} (${fila.modulo})`,
              formatearEntero(fila.total),
              formatearPorcentaje(fila.total, total),
            ],
          }))}
        />
      }
    >
      <RankedBarList label="Actividad por módulo" items={items} />
    </ChartSurface>
  );
}
export const PanelModulos = memo(PanelModulosBase);
