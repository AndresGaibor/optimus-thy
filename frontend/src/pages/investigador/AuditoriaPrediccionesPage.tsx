import { useCallback, useEffect, useState } from 'react';
import type { PrediccionAuditada } from '../../api/predicciones';
import { Button } from '../../design-system/components/atoms/Button';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { Pagination } from '../../design-system/components/molecules/Pagination';
import { DataPanel } from '../../design-system/components/organisms/DataPanel';
import { type FiltrosPredicciones as FiltrosPrediccionesEstado } from './predicciones/compartidos';
import { DetallePrediccion } from './predicciones/DetallePrediccion';
import { FiltrosPredicciones } from './predicciones/FiltrosPredicciones';
import { TablaPredicciones } from './predicciones/TablaPredicciones';
import { useFiltrosPrediccionesUrl } from './predicciones/useFiltrosPrediccionesUrl';
import { usePredicciones } from './predicciones/usePredicciones';
import { useModelosInvestigacion } from './modelos/useModelosInvestigacion';
import { formatearNumero } from './formato';

const LIMITE_POR_PAGINA = 25;

/** Auditoría individual de predicciones con referencia registrada y diferencia. */
export function AuditoriaPrediccionesPage() {
  const { filtros, desplazamiento, cambiarFiltros, limpiarFiltros, cambiarPagina } =
    useFiltrosPrediccionesUrl();
  const [seleccionada, setSeleccionada] = useState<PrediccionAuditada | null>(null);
  const modelos = useModelosInvestigacion();

  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const { items, total, cargando, error, recargar } = usePredicciones(
    filtros,
    LIMITE_POR_PAGINA,
    desplazamiento,
    rangoInvalido,
  );

  const hayFiltros = Object.values(filtros).some(Boolean);

  const alCambiarFiltros = useCallback(
    (siguientes: FiltrosPrediccionesEstado) => {
      setSeleccionada(null);
      cambiarFiltros(siguientes);
    },
    [cambiarFiltros],
  );

  const alCambiarPagina = useCallback(
    (offset: number) => {
      setSeleccionada(null);
      cambiarPagina(offset);
    },
    [cambiarPagina],
  );

  useEffect(() => {
    if (seleccionada && !items.some((item) => item.id === seleccionada.id)) {
      setSeleccionada(null);
    }
  }, [items, seleccionada]);

  useEffect(() => {
    if (!cargando && !error && total > 0 && desplazamiento >= total) {
      alCambiarPagina(Math.floor((total - 1) / LIMITE_POR_PAGINA) * LIMITE_POR_PAGINA);
    }
  }, [cargando, error, total, desplazamiento, alCambiarPagina]);

  const desde = total === 0 ? 0 : desplazamiento + 1;
  const hasta = Math.min(desplazamiento + LIMITE_POR_PAGINA, total);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Predicciones auditadas"
        description="Caso por caso: predicción del modelo, referencia médica registrada y diferencia."
      />

      <FiltrosPredicciones
        filtros={filtros}
        modelos={modelos}
        rangoInvalido={rangoInvalido}
        onCambio={alCambiarFiltros}
      />

      {rangoInvalido ? (
        <Callout tone="warning" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </Callout>
      ) : null}

      {error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar las predicciones">
          {error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {cargando ? (
        <div className="flex justify-center p-10">
          <Spinner size="lg" label="Cargando predicciones auditadas" />
        </div>
      ) : null}

      {!cargando && !error && !rangoInvalido && total === 0 ? (
        <EmptyState
          as="h2"
          title="Sin predicciones"
          description={
            hayFiltros
              ? 'Ningún caso coincide con los filtros aplicados. Ajusta el período, el modelo o la referencia.'
              : 'Ajusta los filtros para consultar otro período, resultado o caso.'
          }
          action={
            hayFiltros ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSeleccionada(null);
                  limpiarFiltros();
                }}
              >
                Limpiar filtros
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {!cargando && !error && !rangoInvalido && total > 0 ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-foreground">
              {formatearNumero(total)}{' '}
              {total === 1 ? 'predicción auditada' : 'predicciones auditadas'}
            </p>
            <p className="text-sm text-muted-foreground">
              Mostrando {formatearNumero(desde)}–{formatearNumero(hasta)} · más reciente primero
            </p>
          </div>
          <DataPanel
            footer={
              <Pagination
                total={total}
                limit={LIMITE_POR_PAGINA}
                offset={desplazamiento}
                onOffsetChange={alCambiarPagina}
                itemLabel="predicción"
              />
            }
          >
            <TablaPredicciones
              predicciones={items}
              seleccionadaId={seleccionada?.id ?? null}
              onSeleccionar={setSeleccionada}
            />
          </DataPanel>
        </>
      ) : null}

      <p className="text-xs text-muted-foreground">
        La predicción es inmutable; la referencia registrada es la decisión médica y nunca modifica
        el resultado del modelo. Cada consulta queda registrada en la bitácora.
      </p>

      <DetallePrediccion prediccion={seleccionada} onCerrar={() => setSeleccionada(null)} />
    </section>
  );
}
