import { RefreshCw } from 'lucide-react';
import { FILTROS_ERRORES_VACIOS, hayFiltrosActivos } from '../../api/observabilidad';
import {
  Badge,
  Button,
  Callout,
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  Pagination,
  Skeleton,
  StatCard,
  TrendBars,
} from '../../design-system';
import { ErroresAppDetalle } from './ErroresAppDetalle';
import { ErroresAppFiltros } from './ErroresAppFiltros';
import { ErroresAppTabla } from './ErroresAppTabla';
import { LIMITE_ERRORES_APP, useErroresApp } from './useErroresApp';

export function ErroresAppPage() {
  const {
    filtros,
    desplazamiento,
    setDesplazamiento,
    datos,
    cargando,
    errorLista,
    seleccionado,
    detalle,
    cargandoDetalle,
    errorDetalle,
    resolviendo,
    estadisticas,
    cargar,
    cargarEstadisticas,
    cambiarFiltros,
    abrirDetalle,
    cerrarDetalle,
    resolver,
  } = useErroresApp();

  const hayFiltros = hayFiltrosActivos(filtros);
  const errores = datos?.items ?? [];
  const total = datos?.total ?? 0;
  const cargandoInicial = cargando && datos === null;
  const porDia = (estadisticas?.por_dia ?? []).slice(-7).map((dia) => ({
    label: dia.fecha.slice(5).split('-').reverse().join('/'),
    value: dia.total,
    tone: 'info' as const,
  }));

  return (
    <section aria-busy={cargando} className="@container flex flex-col gap-5">
      <PageHeader
        eyebrow="Administrador"
        title="Errores"
        description="Errores y avisos de frontend y backend, agrupados por huella. Los datos sensibles se redactan antes de guardarse."
        actions={
          <Button
            variant="secondary"
            size="sm"
            disabled={cargando}
            onClick={() => {
              void cargar();
              void cargarEstadisticas();
            }}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Actualizar
          </Button>
        }
      />
      {estadisticas ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Grupos pendientes" value={estadisticas.pendientes} tone="warning" />
            <StatCard label="Grupos resueltos" value={estadisticas.resueltos} tone="success" />
            <StatCard label="Ocurrencias 24 h" value={estadisticas.ocurrencias_24h} tone="info" />
            <StatCard label="Ocurrencias 7 días" value={estadisticas.ocurrencias_7d} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <TrendBars
                caption="Ocurrencias por día (últimos 7 días)"
                items={porDia.map((item) => ({
                  ...item,
                  tone: item.value > 0 ? 'info' : 'neutral',
                }))}
              />
            </Card>
            <Card className="p-5">
              <p className="mb-3 text-sm font-medium text-foreground">
                Rutas con más ocurrencias (7 días)
              </p>
              {estadisticas.top_rutas.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {estadisticas.top_rutas.map((ruta) => (
                    <li key={ruta.etiqueta} className="flex items-center justify-between gap-3">
                      <code className="truncate font-mono text-xs text-foreground">
                        {ruta.etiqueta}
                      </code>
                      <Badge tone="neutral">{ruta.total}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Sin ocurrencias recientes.</p>
              )}
            </Card>
          </div>
        </div>
      ) : null}
      <ErroresAppFiltros filtros={filtros} onCambio={cambiarFiltros} />
      <p role="status" aria-live="polite" className="sr-only">
        {cargando ? 'Cargando errores…' : `${total} ${total === 1 ? 'error' : 'errores'}`}
      </p>

      {errorLista ? (
        <Callout tone="danger" title="No se pudieron cargar los errores" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>{errorLista}</p>
            <Button variant="secondary" size="sm" onClick={() => void cargar()}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {cargandoInicial ? (
        <div aria-hidden="true" className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((indice) => (
            <Skeleton key={indice} className="h-14 border border-border" />
          ))}
        </div>
      ) : null}

      {!cargandoInicial && datos && errores.length === 0 ? (
        <EmptyState
          as="h2"
          title={hayFiltros ? 'Sin coincidencias' : 'Sin errores registrados'}
          description={
            hayFiltros
              ? 'Ningún error coincide con los filtros aplicados. Ajusta la búsqueda o los filtros.'
              : 'Todavía no se ha registrado ningún error inesperado.'
          }
          action={
            hayFiltros ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => cambiarFiltros(FILTROS_ERRORES_VACIOS)}
              >
                Limpiar filtros
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {!cargandoInicial && datos && errores.length > 0 ? (
        <div className="flex flex-col gap-3">
          <ErroresAppTabla errores={errores} onVerDetalle={(grupo) => void abrirDetalle(grupo)} />
          <Pagination
            total={total}
            limit={LIMITE_ERRORES_APP}
            offset={desplazamiento}
            onOffsetChange={setDesplazamiento}
            itemLabel="error"
          />
        </div>
      ) : null}

      <Dialog
        open={seleccionado !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarDetalle();
        }}
        side="right"
        title={seleccionado ? `Detalle de ${seleccionado.tipo ?? 'error'}` : 'Detalle del error'}
        description="Información técnica saneada del error agrupado."
        footer={
          detalle ? (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-small text-muted-foreground">
                {detalle.resuelto ? 'Error resuelto' : 'Pendiente de resolver'}
              </span>
              {!detalle.resuelto ? (
                <Button size="sm" loading={resolviendo} onClick={() => void resolver()}>
                  Marcar como resuelto
                </Button>
              ) : null}
            </div>
          ) : null
        }
      >
        <ErroresAppDetalle
          detalle={detalle}
          cargando={cargandoDetalle}
          error={errorDetalle}
          onReintentar={() => {
            if (seleccionado) void abrirDetalle(seleccionado);
          }}
        />
      </Dialog>
    </section>
  );
}
