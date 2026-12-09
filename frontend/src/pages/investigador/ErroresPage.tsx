import { useCallback, useState } from 'react';
import { type ErrorPrediccion, type FiltrosErrores as Filtros } from '../../api/errores';
import { Button } from '../../design-system/components/atoms/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../design-system/components/atoms/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system/components/atoms/Table';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { Pagination } from '../../design-system/components/molecules/Pagination';
import { Badge } from '../../design-system/components/atoms/Badge';
import { fechaHora } from '../../lib/fecha';
import { versionMostrada } from '../../lib/modelo';
import { FiltrosErrores } from './ErroresFiltros';
import { useErrores } from './errores/useErrores';
import { useModelosInvestigacion } from './modelos/useModelosInvestigacion';
import { etiquetaResultado } from './predicciones/compartidos';

const SIN_DATO = '—';
const LIMITE_POR_PAGINA = 25;

const ETIQUETA_TIPO: Record<ErrorPrediccion['tipo'], string> = {
  falso_positivo: 'Falso positivo',
  falso_negativo: 'Falso negativo',
};

function contador(cantidad: number, singular: string, plural: string): string {
  return `${cantidad.toLocaleString('es-EC')} ${cantidad === 1 ? singular : plural}`;
}

function TonoTipo({ tipo }: { tipo: ErrorPrediccion['tipo'] }) {
  return (
    <Badge tone={tipo === 'falso_positivo' ? 'warning' : 'danger'}>{ETIQUETA_TIPO[tipo]}</Badge>
  );
}

/**
 * ## Cuándo usarlo
 * Para revisar dónde falla el modelo, separando falsos positivos y negativos.
 * ## Cuándo no usarlo
 * No sustituye a la auditoría de una predicción concreta ni a las métricas agregadas.
 * ## Anatomía
 * - Encabezado, filtros de fecha, tipo y modelo, contadores, tabla y paginación.
 * ## Accesibilidad
 * Los filtros llevan etiqueta visible; el estado de carga se anuncia y los errores usan `role="alert"`.
 * ## Responsive
 * La tabla se desplaza horizontalmente; los filtros y contadores se apilan en pantallas estrechas.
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

  const cambiarFiltros = useCallback((siguientes: Filtros) => {
    setFiltros(siguientes);
    setDesplazamiento(0);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Análisis de errores"
        description="Predicciones que el médico corrigió: falsos positivos y falsos negativos."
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

      <Card>
        <CardHeader>
          <CardTitle as="h2" className="text-lg">
            Correcciones registradas
          </CardTitle>
          {datos ? (
            <CardDescription>
              Totales del periodo:{' '}
              {contador(datos.falsos_positivos, 'falso positivo', 'falsos positivos')} ·{' '}
              {contador(datos.falsos_negativos, 'falso negativo', 'falsos negativos')}
            </CardDescription>
          ) : null}
          {!datos && !error && !rangoInvalido ? (
            <CardDescription>Cargando el reparto de errores.</CardDescription>
          ) : null}
        </CardHeader>
        <CardContent>
          {error ? (
            <Callout tone="danger" role="alert">
              {error}
              <div className="mt-3">
                <Button variant="secondary" size="sm" onClick={recargar}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          ) : cargando ? (
            <p role="status" className="text-sm text-muted-foreground">
              Cargando errores…
            </p>
          ) : !datos || datos.items.length === 0 ? (
            <EmptyState
              title="Sin errores registrados"
              description="Las predicciones corregidas por un médico aparecerán aquí."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table caption="Predicciones corregidas por el médico">
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Caso</TableHead>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Modelo</TableHead>
                    <TableHead>Predicción</TableHead>
                    <TableHead>Corrección</TableHead>
                    <TableHead>Confianza</TableHead>
                    <TableHead>Fecha</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {datos.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <TonoTipo tipo={item.tipo} />
                      </TableCell>
                      <TableCell className="text-xs">{item.caso_codigo}</TableCell>
                      <TableCell className="text-xs">{item.paciente_codigo}</TableCell>
                      <TableCell>
                        {item.modelo.nombre} {versionMostrada(item.modelo.version)}
                      </TableCell>
                      <TableCell>{etiquetaResultado(item.resultado).texto}</TableCell>
                      <TableCell>{etiquetaResultado(item.resultado_corregido).texto}</TableCell>
                      <TableCell className="tabular-nums">
                        {item.confianza === null ? SIN_DATO : item.confianza.toFixed(2)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {fechaHora(item.creado_en) ?? SIN_DATO}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {!rangoInvalido && datos && !error ? (
        <Pagination
          total={total}
          limit={LIMITE_POR_PAGINA}
          offset={desplazamiento}
          onOffsetChange={setDesplazamiento}
          itemLabel="error"
        />
      ) : null}
    </div>
  );
}
