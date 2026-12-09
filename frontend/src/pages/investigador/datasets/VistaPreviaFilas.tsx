import { useState } from 'react';
import type { Dataset } from '../../../api/datasets';
import { Button } from '../../../design-system/components/atoms/Button';
import { Select } from '../../../design-system/components/atoms/Select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { EmptyState } from '../../../design-system/components/molecules/EmptyState';
import { formatearNumero } from '../formato';
import { COLUMNAS_CASO, valorCaso } from './compartidos';

const FILAS_VISTA_PREVIA = 8;
const GRUPOS = {
  resumen: [
    'sujeto',
    'edad_rango',
    'mes_caso',
    'tsh',
    'tamano_nodulo_mm',
    'tirads',
    'cie10',
    'tipo_diagnostico',
  ],
  laboratorio: ['sujeto', 'edad_rango', 'mes_caso', 'tsh', 't3', 't4'],
  clinica: [
    'sujeto',
    'edad_rango',
    'mes_caso',
    'tamano_nodulo_mm',
    'lateralidad',
    'tirads',
    'bethesda',
    'cie10',
    'tipo_diagnostico',
    'tipo_consulta',
  ],
} as const;
type VistaColumnas = keyof typeof GRUPOS | 'todas';

interface VistaPreviaFilasProps {
  dataset: Dataset;
}

/**
 * Vista previa paginada de las filas ya autorizadas de un dataset.
 *
 * Cuándo usarlo: dentro del detalle de un dataset que publica filas
 * seudonimizadas y ya fueron recibidas.
 * Cuándo no usarlo: para cargar filas nuevas o para conjuntos sin filas
 * publicadas; en ese caso se muestra el estado vacío.
 * Anatomía: encabezado con el rango visible, tabla de columnas y controles
 * anterior/siguiente de ocho filas.
 * Accesibilidad: la tabla tiene título, los botones deshabilitados conservan
 * su etiqueta y el rango visible se anuncia como texto.
 * Responsive: la tabla conserva su desplazamiento horizontal y los controles
 * se alinean al final del bloque.
 */
export function VistaPreviaFilas({ dataset }: VistaPreviaFilasProps) {
  const [vista, setVista] = useState<VistaColumnas>('resumen');
  const columnas =
    vista === 'todas'
      ? COLUMNAS_CASO
      : COLUMNAS_CASO.filter((columna) =>
          (GRUPOS[vista] as readonly string[]).includes(columna.clave),
        );
  const [pagina, setPagina] = useState<{ id: string; offset: number } | null>(null);
  const offset =
    pagina?.id === dataset.id
      ? Math.min(
          pagina.offset,
          Math.max(
            0,
            Math.floor((dataset.items.length - 1) / FILAS_VISTA_PREVIA) * FILAS_VISTA_PREVIA,
          ),
        )
      : 0;
  const filas = dataset.items.slice(offset, offset + FILAS_VISTA_PREVIA);
  const hayMasFilas = dataset.items.length > FILAS_VISTA_PREVIA;

  return (
    <section aria-labelledby="filas-dataset" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="filas-dataset" className="text-sm font-semibold text-foreground">
          Vista previa de filas
        </h3>
        <p className="text-xs text-muted-foreground">
          {filas.length > 0
            ? `${formatearNumero(offset + 1)}–${formatearNumero(offset + filas.length)}`
            : '0'}{' '}
          de {formatearNumero(dataset.items.length)} filas disponibles
        </p>
      </div>
      {dataset.items.length === 0 ? (
        <EmptyState
          title="Sin filas seudonimizadas"
          description="El conjunto no publicó filas; revisa sus criterios de inclusión."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="vista-columnas-dataset" className="text-small font-medium">
                Columnas
              </label>
              <Select
                id="vista-columnas-dataset"
                value={vista}
                onChange={(evento) => setVista(evento.currentTarget.value as VistaColumnas)}
              >
                <option value="resumen">Resumen</option>
                <option value="laboratorio">Laboratorio</option>
                <option value="clinica">Datos clínicos</option>
                <option value="todas">Todas</option>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              {columnas.length} de {COLUMNAS_CASO.length} columnas · No cambia la exportación
            </p>
          </div>
          <Table caption="Filas seudonimizadas del dataset">
            <TableHeader>
              <TableRow>
                {columnas.map((columna) => (
                  <TableHead key={columna.clave} className="whitespace-nowrap">
                    {columna.titulo}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((fila, indice) => (
                <TableRow key={`${fila.sujeto}-${indice}`}>
                  {columnas.map((columna) => (
                    <TableCell key={columna.clave} className="whitespace-nowrap">
                      {valorCaso(fila, columna.clave)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {hayMasFilas ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() =>
                  setPagina({ id: dataset.id, offset: Math.max(0, offset - FILAS_VISTA_PREVIA) })
                }
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + FILAS_VISTA_PREVIA >= dataset.items.length}
                onClick={() => setPagina({ id: dataset.id, offset: offset + FILAS_VISTA_PREVIA })}
              >
                Siguiente
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
