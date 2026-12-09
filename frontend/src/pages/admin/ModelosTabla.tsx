import { Power } from 'lucide-react';
import type { ModeloIA } from '../../api/modelos';
import {
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import { fechaDeRegistro, versionMostrada } from './modelosIA';

interface ModelosTablaProps {
  /** Versiones registradas en el orden devuelto por la API, incluida la activa. */
  modelos: ModeloIA[];
  /** Abre la confirmación; nunca activa por sí misma. */
  onActivar: (modelo: ModeloIA) => void;
  /** Abre el panel técnico de la versión. */
  onVerDetalle: (modelo: ModeloIA) => void;
  /** Hay una operación en curso y no se permite otra activación. */
  ocupada: boolean;
}

/**
 * Tabla de versiones registradas de modelos de IA.
 *
 * ## Cuándo usarlo
 * Dentro de la página de Modelos de IA, como registro único de versiones.
 * ## Cuándo no usarlo
 * No para métricas clínicas ni para versiones de otros recursos.
 * ## Anatomía
 * Columnas de modelo y versión, fecha de registro, estado y acciones de detalle y activación;
 * las filas activas se destacan con el tono de superficie sutil.
 * ## Accesibilidad
 * La tabla se nombra con `caption`; el estado añade texto al punto; activar pide confirmación y
 * el detalle abre un panel con nombre accesible.
 * ## Responsive
 * La región de la tabla desplaza horizontalmente en pantallas estrechas; nombre y versión se
 * apilan sin cortar las acciones.
 */
export function ModelosTabla({ modelos, onActivar, onVerDetalle, ocupada }: ModelosTablaProps) {
  return (
    <Table caption="Versiones registradas de modelos de IA" containerClassName="rounded-none">
      <TableHeader>
        <TableRow>
          <TableHead>Modelo y versión</TableHead>
          <TableHead className="w-44 whitespace-nowrap">Fecha de registro</TableHead>
          <TableHead className="w-28">Estado</TableHead>
          <TableHead className="w-48 text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {modelos.map((modelo) => (
          <TableRow key={modelo.id} className={modelo.activo ? 'bg-surface-subtle/60' : undefined}>
            <TableCell className="py-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{modelo.nombre}</span>
                <span className="text-small text-muted-foreground">
                  {versionMostrada(modelo.version)}
                </span>
              </div>
            </TableCell>
            <TableCell className="whitespace-nowrap py-3">
              {fechaDeRegistro(modelo.creado_en)}
            </TableCell>
            <TableCell className="py-3">
              <StatusBadge kind="user" status={modelo.activo ? 'Activo' : 'Inactivo'} compact />
            </TableCell>
            <TableCell className="py-3">
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Ver detalle de ${modelo.nombre} ${versionMostrada(modelo.version)}`}
                  onClick={() => onVerDetalle(modelo)}
                >
                  Detalle
                </Button>
                {modelo.activo ? null : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-brand hover:text-brand"
                    onClick={() => onActivar(modelo)}
                    disabled={ocupada}
                  >
                    <Power aria-hidden="true" className="size-4" />
                    Activar
                  </Button>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
