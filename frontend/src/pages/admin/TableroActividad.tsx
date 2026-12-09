import { Link } from 'react-router-dom';
import { EmptyState, HorizontalBarChart, TimeSeriesChart } from '../../design-system';
import type { TableroAdministrador } from '../../api/tablero';
import { etiquetaEvento } from './etiquetas-evento';
import { rangoUltimosDias, urlAuditoria } from './auditoriaEnlaces';

function ultimaFecha(actividad: TableroAdministrador['actividad']): string {
  const fechas = actividad
    .map((evento) => new Date(evento.ultima))
    .filter((fecha) => Number.isFinite(fecha.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  const fecha = fechas[0];
  if (!fecha) return 'Última actividad no disponible';
  const segundos = Math.round((fecha.getTime() - Date.now()) / 1000);
  const formato = new Intl.RelativeTimeFormat('es-EC', { numeric: 'auto' });
  const unidades: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  const unidad = unidades.find(([, duracion]) => Math.abs(segundos) >= duracion);
  return `Última actividad ${unidad ? formato.format(Math.round(segundos / unidad[1]), unidad[0]) : formato.format(segundos, 'second')}`;
}

function etiquetaDia(fecha: string, dias: number): string {
  const valor = new Date(`${fecha}T12:00:00`);
  if (!Number.isFinite(valor.getTime())) return fecha;
  return new Intl.DateTimeFormat(
    'es-EC',
    dias > 30 ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' },
  ).format(valor);
}

/** Ranking de tipos de evento y actividad diaria del período consultado. */
export function TableroActividad({
  actividad,
  actividadDiaria,
  dias,
}: {
  actividad: TableroAdministrador['actividad'];
  actividadDiaria: TableroAdministrador['actividad_diaria'];
  dias: number;
}) {
  const periodo = rangoUltimosDias(dias);
  const serie = (actividadDiaria ?? []).map((dia) => ({
    label: etiquetaDia(dia.fecha, dias),
    value: dia.total,
  }));
  const ranking = actividad.map((evento) => ({
    label: etiquetaEvento(evento.accion).titulo,
    value: evento.total,
  }));
  const totalPeriodo = serie.reduce((suma, punto) => suma + punto.value, 0);
  const maximo = serie.reduce((max, punto) => Math.max(max, punto.value), 0);
  const ultimaActividad = ultimaFecha(actividad);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <TimeSeriesChart
        title="Actividad registrada"
        description={`Eventos de auditoría de los últimos ${dias} días.`}
        data={serie}
        seriesName="Eventos"
        footer={`Total del período: ${totalPeriodo.toLocaleString('es-EC')} · Día con más actividad: ${maximo.toLocaleString('es-EC')} eventos.`}
        actions={
          <Link
            to={urlAuditoria(periodo)}
            className="inline-flex min-h-8 items-center text-small font-medium text-primary hover:underline"
          >
            Ver toda la auditoría
          </Link>
        }
        height={260}
      />

      <p className="text-small text-muted-foreground">{ultimaActividad}</p>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          {ranking.length === 0 ? (
            <EmptyState
              title="Sin actividad en el período"
              description={
                dias === 7
                  ? 'No hay actividad registrada en los últimos siete días.'
                  : `No hay actividad registrada en los últimos ${dias} días.`
              }
            />
          ) : (
            <HorizontalBarChart
              title="Eventos más frecuentes"
              description={
                dias === 7
                  ? 'Tipos de evento con más registros en la última semana.'
                  : `Tipos de evento con más registros en los últimos ${dias} días.`
              }
              data={ranking}
              seriesName="Eventos"
              maxItems={8}
              height={Math.max(240, Math.min(ranking.length, 8) * 32)}
              footer="El ranking agrupa tipos de evento; no representa personas ni la suma total de la actividad."
            />
          )}
        </div>
        <div className="rounded-panel border border-border bg-surface p-4 shadow-xs">
          <h2 className="text-title text-foreground">Resumen del período</h2>
          <p className="mt-0.5 text-small text-muted-foreground">
            Magnitudes de la actividad consultada.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-caption text-muted-foreground">Eventos</dt>
              <dd className="text-xl font-semibold tabular-nums text-foreground">
                {totalPeriodo.toLocaleString('es-EC')}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-muted-foreground">Media diaria</dt>
              <dd className="text-xl font-semibold tabular-nums text-foreground">
                {(dias > 0 ? totalPeriodo / dias : 0).toFixed(1)}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-muted-foreground">Día con más eventos</dt>
              <dd className="text-xl font-semibold tabular-nums text-foreground">
                {maximo.toLocaleString('es-EC')}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-muted-foreground">Tipos de evento</dt>
              <dd className="text-xl font-semibold tabular-nums text-foreground">
                {ranking.length.toLocaleString('es-EC')}
              </dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-border-subtle pt-3 text-caption text-muted-foreground">
            El total suma los eventos diarios del período; no equivale al volumen de datos de la
            institución.
          </p>
        </div>
      </div>
    </div>
  );
}
