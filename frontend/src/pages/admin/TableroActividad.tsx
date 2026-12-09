import { Link } from 'react-router-dom';
import { TrendBars } from '../../design-system/components/organisms/TrendBars';
import type { TableroAdministrador } from '../../api/tablero';
import { fechaHora } from '../../lib/fecha';
import { etiquetaEvento } from './etiquetas-evento';
import { rangoUltimosDias, urlAuditoria } from './auditoriaEnlaces';
import { RankedBars } from './RankedBars';

function fechaDe(valor: string): Date | null {
  const fecha = new Date(valor);
  return Number.isFinite(fecha.getTime()) ? fecha : null;
}

function fechaRelativa(fecha: Date): string {
  const segundos = Math.round((fecha.getTime() - Date.now()) / 1000);
  const unidades: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
  ];
  const unidad = unidades.find(([, duracion]) => Math.abs(segundos) >= duracion);
  const formato = new Intl.RelativeTimeFormat('es-EC', { numeric: 'auto' });
  if (!unidad) return formato.format(segundos, 'second');
  return formato.format(Math.round(segundos / unidad[1]), unidad[0]);
}

function diaCorto(fecha: string): string {
  const valor = new Date(`${fecha}T12:00:00`);
  if (!Number.isFinite(valor.getTime())) return fecha;
  return new Intl.DateTimeFormat('es-EC', { weekday: 'short', day: 'numeric' }).format(valor);
}

/** Ranking de tipos de evento y actividad diaria de los últimos siete días. */
export function TableroActividad({
  actividad,
  actividadDiaria,
}: {
  actividad: TableroAdministrador['actividad'];
  actividadDiaria: TableroAdministrador['actividad_diaria'];
}) {
  const periodo = rangoUltimosDias(7);
  const serie = (actividadDiaria ?? []).map((dia) => ({
    label: diaCorto(dia.fecha),
    value: dia.total,
    valueLabel: dia.total.toLocaleString('es-EC'),
  }));

  return (
    <section aria-labelledby="actividad-titulo">
      <div className="rounded-card border border-border bg-surface">
        <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="actividad-titulo" className="text-title text-foreground">
              Eventos más frecuentes
            </h2>
            <p className="mt-1 text-small text-muted-foreground">
              Los 10 tipos de evento con más registros en los últimos siete días.
            </p>
          </div>
          <Link
            to={urlAuditoria(periodo)}
            className="inline-flex min-h-7 items-center text-small font-medium text-primary hover:underline"
          >
            Ver toda la auditoría
          </Link>
        </div>

        <div className="p-4">
          <RankedBars
            caption="Tipos de evento más frecuentes de los últimos siete días"
            emptyLabel="No hay actividad registrada en los últimos siete días."
            items={actividad.map((evento) => {
              const fecha = fechaDe(evento.ultima);
              return {
                key: evento.accion,
                value: evento.total,
                label: (
                  <Link
                    to={urlAuditoria({ ...periodo, accion: evento.accion })}
                    className="hover:text-primary hover:underline"
                    aria-label={`Ver eventos «${etiquetaEvento(evento.accion).titulo}» en la auditoría`}
                  >
                    {etiquetaEvento(evento.accion).titulo}
                  </Link>
                ),
                detail: fecha ? (
                  <time dateTime={evento.ultima} title={fechaHora(evento.ultima) ?? undefined}>
                    Última actividad {fechaRelativa(fecha)}
                  </time>
                ) : (
                  'Última actividad no disponible'
                ),
              };
            })}
          />
        </div>

        <div className="border-t border-border p-4">
          <TrendBars items={serie} caption="Actividad diaria de los últimos siete días" />
        </div>

        <p className="border-t border-border px-4 py-3 text-caption text-muted-foreground">
          El ranking agrupa tipos de evento; no representa personas ni la suma total de la
          actividad.
        </p>
      </div>
    </section>
  );
}
