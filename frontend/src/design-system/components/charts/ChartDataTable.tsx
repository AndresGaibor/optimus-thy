import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ChartDataColumn {
  key: string;
  label: string;
  /** Las columnas numéricas se alinean a la derecha. */
  align?: 'left' | 'right';
}

export interface ChartDataRow {
  /** Clave estable; no depende de la etiqueta visible. */
  key: string;
  /** Una celda por columna; la primera actúa como encabezado de fila. */
  cells: readonly ReactNode[];
  /** Marca la fila (por ejemplo el día en curso) sin depender solo del color. */
  emphasized?: boolean;
}

export interface ChartDataTableProps {
  /** Descripción accesible de la tabla; debe indicar la granularidad. */
  caption: string;
  columns: readonly ChartDataColumn[];
  rows: readonly ChartDataRow[];
  className?: string;
}

/**
 * Tabla equivalente de un gráfico, para la vista Tabla de `ChartSurface`.
 *
 * ## Cuándo usarlo
 * Para dar acceso a todos los valores que dibuja un gráfico, en orden y sin recortes.
 * ## Cuándo no usarlo
 * No para listados con acciones, filtros o paginación; usa `Table`.
 * ## Anatomía
 * Tabla con `caption` oculto visualmente, encabezado fijo al desplazar y primera columna como encabezado de fila.
 * ## Accesibilidad
 * `th scope="col"` y `th scope="row"`; los números van alineados a la derecha en cifras tabulares. El contenedor desplazable lo aporta `ChartSurface`.
 * ## Responsive
 * Ocupa todo el ancho; en paneles estrechos el contenedor desplaza sin cortar columnas.
 */
export function ChartDataTable({ caption, columns, rows, className }: ChartDataTableProps) {
  return (
    <table
      className={cn('w-full border-separate border-spacing-0 text-left text-small', className)}
    >
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((columna) => (
            <th
              key={columna.key}
              scope="col"
              className={cn(
                'sticky top-0 border-b border-border bg-surface py-1.5 pr-4 font-medium text-muted-foreground last:pr-0',
                columna.align === 'right' && 'text-right',
              )}
            >
              {columna.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((fila) => (
          <tr key={fila.key} className={cn(fila.emphasized && 'font-medium')}>
            {fila.cells.map((celda, indice) => {
              const columna = columns[indice];
              const clases = cn(
                'border-b border-border-subtle py-1.5 pr-4 last:pr-0',
                columna?.align === 'right' && 'text-right tabular-nums',
              );
              return indice === 0 ? (
                <th key={columna?.key ?? indice} scope="row" className={cn(clases, 'font-normal')}>
                  {celda}
                </th>
              ) : (
                <td key={columna?.key ?? indice} className={clases}>
                  {celda}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
