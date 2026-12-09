import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button, Callout, PageHeader, Spinner } from '../../design-system';
import { obtenerTablero, type TableroAdministrador } from '../../api/tablero';
import { horaCorta } from '../../lib/fecha';
import { TableroActividad } from './TableroActividad';
import { TableroAviso } from './TableroAviso';
import { TableroServicios } from './TableroServicios';
import { TableroVolumen } from './TableroVolumen';

export function TableroPage() {
  const [tablero, setTablero] = useState<TableroAdministrador | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(false);
    try {
      setTablero(await obtenerTablero());
      setActualizadoEn(new Date());
    } catch {
      setError(true);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <section className="@container flex flex-col gap-6">
      <PageHeader
        title="Tablero del administrador"
        description="Estado operativo y actividad de los últimos siete días."
        actions={
          <div className="flex items-center gap-3">
            {actualizadoEn ? (
              <span className="text-sm text-muted-foreground">
                Actualizado a las {horaCorta(actualizadoEn)}
              </span>
            ) : null}
            <Button variant="secondary" onClick={() => void cargar()} disabled={cargando}>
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
              <Button variant="outline" size="sm" onClick={() => void cargar()}>
                Reintentar
              </Button>
            </div>
          </div>
        </Callout>
      ) : null}

      {!tablero && cargando ? <Spinner size="lg" label="Cargando el tablero" /> : null}

      {tablero ? (
        <>
          <TableroAviso servicios={tablero.servicios} />
          <TableroVolumen volumen={tablero.volumen} />
          <div className="grid items-start gap-4 @5xl:grid-cols-(--tablero-grid)">
            <TableroActividad
              actividad={tablero.actividad}
              actividadDiaria={tablero.actividad_diaria}
            />
            <TableroServicios servicios={tablero.servicios} />
          </div>
        </>
      ) : null}
    </section>
  );
}
