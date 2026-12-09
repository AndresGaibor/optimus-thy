import { useCallback, useMemo, useState } from 'react';
import { type FiltrosErrores as Filtros } from '../../api/errores';
import { Button } from '../../design-system/components/atoms/Button';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../design-system/components/atoms/Card';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { Pagination } from '../../design-system/components/molecules/Pagination';
import { FiltrosErrores } from './ErroresFiltros';
import { PanelAnalitico } from './errores/PanelAnalitico';
import { TablaErrores } from './errores/TablaErrores';
import { calcularAgregados } from './errores/agregados';
import { useAgregadosErrores } from './errores/useAgregadosErrores';
import { useErrores } from './errores/useErrores';
import { useModelosInvestigacion } from './modelos/useModelosInvestigacion';
import { formatearNumero } from './formato';

const LIMITE_POR_PAGINA = 25;

/**
 * ## Cuándo usarlo
 * Para revisar dónde falla el modelo, con indicadores y distribuciones del período.
 * ## Cuándo no usarlo
 * No sustituye a la auditoría de una predicción concreta ni a las métricas por modelo.
 * ## Anatomía
 * Encabezado, filtros, banda de indicadores, distribuciones, tabla de casos y paginación.
 * ## Accesibilidad
 * Filtros con etiqueta, estado de carga anunciado y errores con `role="alert"`; las barras
 * llevan nombre y valor, y las tablas conservan encabezados.
 * ## Responsive
 * Los indicadores se apilan; las distribuciones pasan a una columna y la tabla se desplaza.
 */
export function ErroresPage() {
  const [filtros, setFiltros] = useState<Filtros>({
    tipo: 'todos',
    desde: '',
    hasta: '',
    modelo: '',
  });
  const [desplazamiento, setDesplazamiento] = useState(0);
  const modelos = useModelosInvestigacion();
  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const { datos, total, cargando, error, recargar } = useErrores(
    filtros,
    LIMITE_POR_PAGINA,
    desplazamiento,
    rangoInvalido,
  );
  const itemsCompletos =
    datos && datos.total > 0 && datos.total <= datos.items.length ? datos.items : null;
  const agregados = useAgregadosErrores(filtros, total, itemsCompletos, rangoInvalido);
  const resumen = useMemo(() => calcularAgregados(agregados.items), [agregados.items]);

  const cambiarFiltros = useCallback((siguientes: Filtros) => {
    setFiltros(siguientes);
    setDesplazamiento(0);
  }, []);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Análisis de errores"
        description="Falsos positivos y negativos del período, con su distribución y evolución."
      />

      <FiltrosErrores
        filtros={filtros}
        modelos={modelos}
        rangoInvalido={rangoInvalido}
        onCambio={cambiarFiltros}
      />

      {rangoInvalido ? (
        <Callout tone="warning" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </Callout>
      ) : null}

      {error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar los errores">
          {error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {cargando && !error ? (
        <div className="flex justify-center p-10">
          <Spinner size="lg" label="Cargando errores" />
        </div>
      ) : null}

      {!cargando && !error && !rangoInvalido && datos ? (
        <div className="space-y-6">
          {datos.total > 0 ? (
            <PanelAnalitico
              datos={datos}
              agregados={resumen}
              cargando={agregados.cargando}
              error={agregados.error}
              onReintentar={agregados.recargar}
            />
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle as="h2" className="text-lg">
                Correcciones registradas
              </CardTitle>
              <CardDescription>
                Totales del periodo: {formatearNumero(datos.falsos_positivos)}{' '}
                {datos.falsos_positivos === 1 ? 'falso positivo' : 'falsos positivos'} ·{' '}
                {formatearNumero(datos.falsos_negativos)}{' '}
                {datos.falsos_negativos === 1 ? 'falso negativo' : 'falsos negativos'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {datos.items.length === 0 ? (
                <EmptyState
                  title="Sin errores registrados"
                  description="Las predicciones corregidas por un médico aparecerán aquí."
                />
              ) : (
                <TablaErrores items={datos.items} />
              )}
            </CardContent>
          </Card>

          <Pagination
            total={total}
            limit={LIMITE_POR_PAGINA}
            offset={desplazamiento}
            onOffsetChange={setDesplazamiento}
            itemLabel="error"
          />
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Los conteos y distribuciones usan todos los casos que cumplen los filtros, no solo la página
        visible. Cada consulta queda registrada en la bitácora.
      </p>
    </section>
  );
}
