import { Link } from 'react-router-dom';
import { EmptyState } from '../../design-system';
import {
  DonutChart,
  HorizontalBarChart,
  TimeSeriesChart,
} from '../../design-system/components/charts';
import type { TableroAdministrador } from '../../api/tablero';
import { etiquetaEvento, nombreModulo } from './etiquetas-evento';
import { rangoUltimosDias, urlAuditoria } from './auditoriaEnlaces';

function ultimaFecha(actividad: TableroAdministrador['actividad']): string {
  const fechas = actividad
    .map((evento) => new Date(evento.ultima))
    .filter((fecha) => Number.isFinite(fecha.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  const fecha = fechas[0];
  if (!fecha) return 'Sin actividad registrada en el período';
  const formato = new Intl.DateTimeFormat('es-EC', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `Última actividad registrada: ${formato.format(fecha)}`;
}

function etiquetaDia(fecha: string, dias: number): string {
  const valor = new Date(`${fecha}T12:00:00`);
  if (!Number.isFinite(valor.getTime())) return fecha;
  return new Intl.DateTimeFormat(
    'es-EC',
    dias > 30 ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' },
  ).format(valor);
}

function Estadistica({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-caption text-muted-foreground">{etiqueta}</dt>
      <dd className="text-lg font-semibold tabular-nums text-foreground">{valor}</dd>
    </div>
  );
}

/** Actividad diaria del período; las cifras resumen el mismo universo que la serie. */
export function TableroActividad({
  actividad,
  actividadDiaria,
  totalEventos,
  dias,
}: {
  actividad: TableroAdministrador['actividad'];
  actividadDiaria: TableroAdministrador['actividad_diaria'];
  totalEventos: number;
  dias: number;
}) {
  const serie = (actividadDiaria ?? []).map((dia) => ({
    label: etiquetaDia(dia.fecha, dias),
    value: dia.total,
  }));
  const maximo = serie.reduce((max, punto) => Math.max(max, punto.value), 0);
  const media = dias > 0 ? totalEventos / dias : 0;
  const periodo = rangoUltimosDias(dias);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <dl className="grid grid-cols-3 gap-3">
        <Estadistica etiqueta="Eventos" valor={totalEventos.toLocaleString('es-EC')} />
        <Estadistica
          etiqueta="Media diaria"
          valor={media.toLocaleString('es-EC', { maximumFractionDigits: 1 })}
        />
        <Estadistica etiqueta="Día con más eventos" valor={maximo.toLocaleString('es-EC')} />
      </dl>
      <TimeSeriesChart
        title="Actividad diaria"
        data={serie}
        seriesName="Eventos"
        actions={
          <Link
            to={urlAuditoria(periodo)}
            className="inline-flex min-h-8 items-center text-small font-medium text-primary hover:underline"
          >
            Ver auditoría
          </Link>
        }
        height={210}
      />
      <p className="text-small text-muted-foreground">{ultimaFecha(actividad)}</p>
    </div>
  );
}

/** Ranking de tipos de evento del período consultado. */
export function TableroRanking({
  actividad,
  dias,
}: {
  actividad: TableroAdministrador['actividad'];
  dias: number;
}) {
  const ranking = actividad.map((evento) => ({
    label: etiquetaEvento(evento.accion).titulo,
    value: evento.total,
  }));
  const visibles = ranking.slice(0, 10);

  return ranking.length === 0 ? (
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
      title="Tipos de evento más frecuentes"
      description={
        ranking.length > visibles.length
          ? `Top 10 de ${ranking.length} tipos de evento. Cada barra cuenta eventos del período.`
          : 'Cada barra cuenta eventos del período; los tipos se agrupan por acción.'
      }
      data={visibles}
      seriesName="Eventos"
      maxItems={10}
      height={Math.max(200, visibles.length * 28)}
    />
  );
}

/** Actividad agregada por módulo de auditoría; no usa el top 10 del ranking. */
export function TableroModulos({
  actividadModulo,
}: {
  actividadModulo: TableroAdministrador['actividad_modulo'];
}) {
  const datos = actividadModulo.map((fila) => ({
    label: nombreModulo(fila.modulo),
    value: fila.total,
  }));

  return datos.length === 0 ? (
    <EmptyState
      title="Sin actividad por módulo"
      description="No hay eventos de auditoría que agrupar en este período."
    />
  ) : (
    <DonutChart
      title="Actividad por módulo"
      description="Eventos del período agrupados por el módulo que los originó."
      data={datos}
      centerLabel="eventos"
      centerValue={datos.reduce((suma, fila) => suma + fila.value, 0).toLocaleString('es-EC')}
      height={240}
    />
  );
}
