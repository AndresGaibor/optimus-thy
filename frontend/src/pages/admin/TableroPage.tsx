import { Lock, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Callout, EmptyState, PageHeader, Skeleton } from '../../design-system';
import { instanteEnZona } from './tablero-datos';
import { TableroActividad } from './TableroActividad';
import { TableroServicios } from './TableroServicios';
import { TableroVolumen } from './TableroVolumen';
import { useTablero } from './useTablero';

function EsqueletoTablero() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5">
      <Skeleton className="h-28 border border-border" />
      <Skeleton className="h-24 border border-border" />
      <Skeleton className="h-16 border border-border" />
      <Skeleton className="h-72 border border-border" />
      <div className="grid gap-4 @5xl:grid-cols-2">
        <Skeleton className="h-72 border border-border" />
        <Skeleton className="h-72 border border-border" />
      </div>
    </div>
  );
}

export function TableroPage() {
  const escenario = new URLSearchParams(window.location.search).get('escenario');
  const [estado, acciones] = useTablero(escenario);
  const { global, actividad, refrescando, errorGlobal, bloqueo } = estado;
  const cargandoInicial = !global && refrescando && !bloqueo;
  const pendiente = actividad !== null && estado.diasSolicitados !== actividad.periodo.dias;
  const actualizado = global ? instanteEnZona(global.actualizadoEn, global.zonaHoraria) : null;

  const anuncio = cargandoInicial
    ? 'Cargando el tablero…'
    : refrescando
      ? 'Actualizando el tablero…'
      : pendiente && estado.cargandoActividad && actividad
        ? `Cargando actividad de ${estado.diasSolicitados} días. Se muestran datos de ${actividad.periodo.dias} días.`
        : '';

  return (
    <section aria-busy={cargandoInicial || refrescando} className="@container flex flex-col gap-5">
      <PageHeader
        title="Tablero"
        actions={
          global ? (
            <>
              {actualizado ? (
                <span className="text-small text-muted-foreground">Actualizado: {actualizado}</span>
              ) : null}
              <Button
                variant="secondary"
                onClick={acciones.actualizar}
                disabled={refrescando}
                className="min-w-36"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={refrescando ? 'animate-spin motion-reduce:animate-none' : ''}
                />
                {refrescando ? 'Actualizando…' : 'Actualizar'}
              </Button>
            </>
          ) : null
        }
      />
      <p role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </p>

      {bloqueo === 'permiso' ? (
        <EmptyState
          icon={Lock}
          as="h2"
          title="No tienes permiso para consultar el tablero."
          description="Pide a un administrador que te asigne el permiso de auditoría."
        />
      ) : null}
      {bloqueo === 'sesion' ? (
        <EmptyState
          icon={Lock}
          as="h2"
          title="Tu sesión expiró."
          description="Inicia sesión de nuevo para consultar el tablero."
          action={
            <Button asChild>
              <Link to="/login">Iniciar sesión</Link>
            </Button>
          }
        />
      ) : null}

      {cargandoInicial ? <EsqueletoTablero /> : null}

      {!global && !refrescando && errorGlobal && !bloqueo ? (
        <Callout tone="danger" title="No pudimos cargar el tablero" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>
              {errorGlobal.tipo === 'red'
                ? 'Comprueba tu conexión e inténtalo de nuevo.'
                : 'Inténtalo de nuevo.'}
            </p>
            <Button onClick={acciones.actualizar}>Reintentar</Button>
          </div>
        </Callout>
      ) : null}

      {global && errorGlobal ? (
        <Callout tone="danger" role="alert">
          No pudimos actualizar el tablero. Se muestran los datos de la última actualización.
        </Callout>
      ) : null}

      {global ? (
        <>
          <TableroVolumen volumen={global.volumen} />
          <TableroServicios
            servicios={global.servicios}
            comprobadoEn={global.servicios_comprobados_en}
            zonaHoraria={global.zonaHoraria}
            ultimoConocido={errorGlobal !== null}
          />
          {actividad ? (
            <TableroActividad
              actividad={actividad}
              diasSolicitados={estado.diasSolicitados}
              cargando={estado.cargandoActividad}
              error={estado.errorActividad}
              onCambiarPeriodo={acciones.cambiarPeriodo}
              onReintentar={acciones.reintentarActividad}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}
