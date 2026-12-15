import { useCallback } from 'react';
import { Button, Callout, DataPanel, EmptyState, Pagination, Spinner } from '../../design-system';
import type { ResultadoGuardado } from '../../api/resultados';
import { FiltrosResultados, type FiltrosResultadosProps } from './FiltrosResultados';
import { ResultadosTabla } from './resultados/ResultadosTabla';
import { LIMITE_POR_PAGINA } from './useResultadosGuardados';
import type { OrdenResultados } from './useFiltrosResultadosUrl';

interface ResultadosListadoProps {
  filtros: FiltrosResultadosProps;
  resultados: ResultadoGuardado[];
  total: number;
  cargando: boolean;
  error: string | null;
  errorRango: string | null;
  orden: OrdenResultados;
  direccion: 'asc' | 'desc';
  desplazamiento: number;
  descargandoId: string | null;
  onOffsetChange: (offset: number) => void;
  onRecargar: () => void;
  onOrden: (orden: OrdenResultados, direccion: 'asc' | 'desc') => void;
  onDescargar: (resultado: ResultadoGuardado) => void;
  onConclusion: (resultado: ResultadoGuardado) => void;
}

/**
 * ## Cuándo usarlo
 * Para representar la lista institucional, sus estados y controles de página.
 * ## Cuándo no usarlo
 * No usarlo para el historial individual de un caso.
 * ## Anatomía
 * Filtros, carga/error/vacío, tabla y paginación del servidor.
 * ## Accesibilidad
 * Reutiliza controles etiquetados y estados de consulta accesibles.
 * ## Responsive
 * La tabla usa el desplazamiento horizontal del componente compartido.
 */
export function ResultadosListado({
  filtros,
  resultados,
  total,
  cargando,
  error,
  errorRango,
  orden,
  direccion,
  desplazamiento,
  descargandoId,
  onOffsetChange,
  onRecargar,
  onOrden,
  onDescargar,
  onConclusion,
}: ResultadosListadoProps) {
  const ordenar = useCallback(
    (nuevo: OrdenResultados) =>
      onOrden(nuevo, orden === nuevo && direccion === 'desc' ? 'asc' : 'desc'),
    [direccion, onOrden, orden],
  );

  return (
    <DataPanel
      filters={<FiltrosResultados {...filtros} />}
      footer={
        error === null && !cargando && total > 0 ? (
          <Pagination
            total={total}
            limit={LIMITE_POR_PAGINA}
            offset={desplazamiento}
            onOffsetChange={onOffsetChange}
            itemLabel="resultado"
          />
        ) : undefined
      }
    >
      {cargando ? (
        <div className="flex justify-center p-10">
          <Spinner size="lg" label="Cargando resultados" />
        </div>
      ) : errorRango ? (
        <p className="p-6 text-sm text-muted-foreground">
          Corrige el rango de fechas para consultar los resultados.
        </p>
      ) : error ? (
        <div className="p-4">
          <Callout tone="danger" title="No se pudieron cargar los resultados" role="alert">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <Button variant="secondary" size="sm" onClick={onRecargar}>
                Reintentar
              </Button>
            </div>
          </Callout>
        </div>
      ) : resultados.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="Sin resultados"
            description="Ajusta los filtros o analiza una ecografía para generar resultados."
          />
        </div>
      ) : (
        <ResultadosTabla
          resultados={resultados}
          descargandoId={descargandoId}
          orden={orden}
          direccion={direccion}
          onOrden={ordenar}
          onDescargar={onDescargar}
          onConclusion={onConclusion}
        />
      )}
    </DataPanel>
  );
}
