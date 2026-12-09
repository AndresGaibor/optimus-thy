import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button, Callout, PageHeader, Spinner } from '../../design-system';
import { obtenerTablero, type TableroAdministrador } from '../../api/tablero';
import { horaCorta } from '../../lib/fecha';
import { TableroActividad, TableroModulos, TableroRanking } from './TableroActividad';
import { TableroServicios } from './TableroServicios';
import { TableroVolumen } from './TableroVolumen';

const PERIODOS = [7, 30, 90] as const;
type Periodo = (typeof PERIODOS)[number];

export function TableroPage() {
  const [tablero, setTablero] = useState<TableroAdministrador | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);
  const [dias, setDias] = useState<Periodo>(7);
  const escenario = new URLSearchParams(window.location.search).get('escenario');

  const cargar = useCallback(
    async (periodo: Periodo = 7) => {
      setCargando(true);
      setError(false);
      try {
        setTablero(await obtenerTablero(periodo, escenario));
        setActualizadoEn(new Date());
      } catch {
        setError(true);
      } finally {
        setCargando(false);
      }
    },
    [escenario],
  );

  useEffect(() => {
    void cargar(dias);
  }, [cargar, dias]);

  return (
    <section className="@container flex flex-col gap-4">
      <PageHeader
        title="Tablero"
        description={`Actividad de los últimos ${dias} días.`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Período de actividad"
              className="inline-flex rounded-control border border-border bg-surface p-0.5"
            >
              {PERIODOS.map((periodo) => (
                <Button
                  key={periodo}
                  type="button"
                  size="sm"
                  variant={dias === periodo ? 'default' : 'ghost'}
                  aria-pressed={dias === periodo}
                  onClick={() => setDias(periodo)}
                  className="min-h-8 px-2.5 text-small"
                >
                  {periodo} d
                </Button>
              ))}
            </div>
            {actualizadoEn ? (
              <span className="text-small text-muted-foreground">
                Actualizado a las {horaCorta(actualizadoEn)}
              </span>
            ) : null}
            <Button variant="secondary" onClick={() => void cargar(dias)} disabled={cargando}>
              <RefreshCw aria-hidden="true" className="size-4" />
              Actualizar
            </Button>
          </div>
        }
      />

      {error ? (
        <Callout tone="danger" title="Error" role="alert">
          <div className="flex flex-col gap-3">
            <p>
              {tablero
                ? 'No se pudo actualizar. Se muestran los datos de la última carga satisfactoria.'
                : 'No se pudo cargar el tablero. Inténtalo de nuevo.'}
            </p>
            <div>
              <Button variant="outline" size="sm" onClick={() => void cargar(dias)}>
                Reintentar
              </Button>
            </div>
          </div>
        </Callout>
      ) : null}

      {!tablero && cargando ? <Spinner size="lg" label="Cargando el tablero" /> : null}

      {tablero ? (
        <>
          <TableroVolumen volumen={tablero.volumen} />
          <div className="grid items-start gap-4 @5xl:grid-cols-12">
            <div className="min-w-0 @5xl:col-span-8">
              <TableroActividad
                actividad={tablero.actividad}
                actividadDiaria={tablero.actividad_diaria}
                totalEventos={tablero.total_eventos}
                dias={dias}
              />
            </div>
            <div className="min-w-0 @5xl:col-span-4">
              <TableroServicios servicios={tablero.servicios} />
            </div>
          </div>
          <div className="grid items-start gap-4 @5xl:grid-cols-12">
            <div className="min-w-0 @5xl:col-span-6">
              <TableroRanking actividad={tablero.actividad} dias={dias} />
            </div>
            <div className="min-w-0 @5xl:col-span-6">
              <TableroModulos actividadModulo={tablero.actividad_modulo} />
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
