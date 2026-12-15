import { Link } from 'react-router-dom';
import type { ActividadTablero, DiasTablero, ErrorTablero } from '../../api/tablero';
import { Button, Callout, EmptyState, SegmentedControl, cn } from '../../design-system';
import { urlAuditoria } from './auditoriaEnlaces';
import { instanteEnZona, rangoCivil } from './tablero-datos';
import { PanelAcciones, PanelModulos, PanelSerie } from './TableroPaneles';

const PERIODOS = [
  { value: 7, label: '7 días' },
  { value: 30, label: '30 días' },
  { value: 90, label: '90 días' },
] as const satisfies readonly { value: DiasTablero; label: string }[];

function desfaseZona(zona: string): string {
  const partes = new Intl.DateTimeFormat('es-EC', {
    timeZone: zona,
    timeZoneName: 'shortOffset',
  }).formatToParts(new Date());
  return partes.find((parte) => parte.type === 'timeZoneName')?.value ?? zona;
}

export interface TableroActividadProps {
  /** Actividad visible; puede ser de un período distinto del solicitado. */
  actividad: ActividadTablero;
  diasSolicitados: DiasTablero;
  cargando: boolean;
  error: ErrorTablero | null;
  onCambiarPeriodo: (dias: DiasTablero) => void;
  onReintentar: () => void;
}

/** Actividad de auditoría del período elegido, con su propio estado de carga y de error. */
export function TableroActividad({
  actividad,
  diasSolicitados,
  cargando,
  error,
  onCambiarPeriodo,
  onReintentar,
}: TableroActividadProps) {
  const { periodo } = actividad;
  const pendiente = diasSolicitados !== periodo.dias;
  const ultima = instanteEnZona(actividad.ultima_actividad, periodo.zona_horaria);
  const cargandoCambio = pendiente && cargando;
  const mensajeCarga = `Cargando actividad de ${diasSolicitados} días. Se muestran datos de ${periodo.dias} días.`;
  return (
    <section aria-labelledby="tablero-actividad" className="flex flex-col gap-4">
      <header className="flex flex-col gap-3 @3xl:flex-row @3xl:items-start @3xl:justify-between">
        <div className="min-w-0 flex-1">
          <h2 id="tablero-actividad" className="text-title text-foreground">
            Actividad de auditoría
          </h2>
          <p className="text-small text-muted-foreground">
            {rangoCivil(periodo.desde, periodo.hasta)}
            {periodo.ultimo_dia_en_curso ? ' · Hoy en curso' : ''} ·{' '}
            {desfaseZona(periodo.zona_horaria)}
          </p>
          <div className="grid min-w-0 text-small text-muted-foreground">
            <p aria-hidden="true" className="invisible col-start-1 row-start-1">
              Cargando actividad de 90 días. Se muestran datos de 90 días.
            </p>
            <p className="col-start-1 row-start-1 break-words">
              {cargandoCambio
                ? mensajeCarga
                : ultima
                  ? `Última actividad registrada: ${ultima}`
                  : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 @3xl:shrink-0">
          <SegmentedControl
            label="Período de actividad"
            options={PERIODOS}
            value={diasSolicitados}
            onChange={onCambiarPeriodo}
          />
          <Button asChild variant="outline" size="sm">
            <Link to={urlAuditoria({ desde: periodo.desde, hasta: periodo.hasta })}>
              Ver auditoría
            </Link>
          </Button>
        </div>
      </header>

      {pendiente && error ? (
        <Callout tone="danger" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>
              {error.tipo === 'datos'
                ? `Los datos de actividad de ${diasSolicitados} días no son coherentes y no se muestran. Se mantienen los datos de ${periodo.dias} días.`
                : `No pudimos cargar la actividad de ${diasSolicitados} días. Se mantienen los datos de ${periodo.dias} días.`}
            </p>
            <Button variant="outline" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      <div
        aria-busy={cargandoCambio}
        className={cn(
          'flex flex-col gap-4 transition-opacity duration-fast ease-standard motion-reduce:transition-none',
          cargandoCambio ? 'opacity-90' : 'opacity-100',
        )}
      >
        {actividad.total_eventos === 0 ? (
          <EmptyState title="No hay actividad registrada en este período." as="h3" />
        ) : (
          <>
            <PanelSerie actividad={actividad} />
            <div className="grid items-start gap-4 @5xl:grid-cols-2">
              <PanelAcciones actividad={actividad} />
              <PanelModulos actividad={actividad} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
