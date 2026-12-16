import { RefreshCw } from 'lucide-react';
import { FILTROS_ERRORES_VACIOS } from '../../api/observabilidad';
import {
  Button,
  Callout,
  Dialog,
  EmptyState,
  PageHeader,
  Pagination,
  Skeleton,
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
    cargar,
    cambiarFiltros,
    abrirDetalle,
    cerrarDetalle,
    resolver,
  } = useErroresApp();

  const hayFiltros = filtros.origen !== '' || filtros.estado !== '';
  const errores = datos?.items ?? [];
  const total = datos?.total ?? 0;
  const cargandoInicial = cargando && datos === null;

  return (
    <section aria-busy={cargando} className="@container flex flex-col gap-5">
      <PageHeader
        eyebrow="Administrador"
        title="Errores"
        description="Errores inesperados de frontend y backend, agrupados por huella. Los datos sensibles se redactan antes de guardarse."
        actions={
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => void cargar()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Actualizar
          </Button>
        }
      />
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
              ? 'Ningún error coincide con los filtros aplicados. Ajusta el origen o el estado.'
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
