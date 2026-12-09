import { useCallback, useState } from 'react';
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
  const agregados = useAgregadosErrores(filtros, (datos?.total ?? 0) > 0, rangoInvalido);

  const cambiarFiltros = useCallback((siguientes: Filtros) => {
    setFiltros(siguientes);
    setDesplazamiento(0);
  }, []);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Análisis de errores"
        description="Discrepancias entre la predicción de la IA y la referencia médica registrada, con su distribución y evolución."
      />

      <Callout tone="info" title="Qué compara esta pantalla">
        Un falso positivo es una predicción de malignidad que la referencia médica corrigió; un
        falso negativo es una predicción sin malignidad que la referencia corrigió. Son
        discrepancias de comparación, no diagnósticos validados.
      </Callout>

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
              agregados={agregados.agregados}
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
        Los conteos y distribuciones comparan la predicción con la referencia médica registrada y
        usan todos los casos que cumplen los filtros, no solo la página visible. La referencia no es
        un estándar diagnóstico independiente. Cada consulta queda registrada en la bitácora.
      </p>
    </section>
  );
}
