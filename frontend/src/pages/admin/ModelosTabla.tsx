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
import { HashCopiable } from './HashCopiable';
import { fechaDeRegistro, versionMostrada } from './modelosIA';

interface ModelosTablaProps {
  /** Versiones registradas en el orden devuelto por la API, incluida la activa. */
  modelos: ModeloIA[];
  /** Abre la confirmación; nunca activa por sí misma. */
  onActivar: (modelo: ModeloIA) => void;
  /** Hay una operación en curso y no se permite otra activación. */
  ocupada: boolean;
}

/**
 * Tabla de versiones registradas de modelos de IA.
 *
 * ## Cuándo usarlo
 * Dentro de la página de Modelos de IA, para revisar versiones y activar una inactiva.
 * ## Cuándo no usarlo
 * No para métricas clínicas ni para versiones de otros recursos.
 * ## Anatomía
 * Columnas de modelo y versión, SHA-256, fecha de registro, estado y acciones; filas de 56 px.
 * ## Accesibilidad
 * La tabla se nombra con `caption`; el estado añade texto al punto; la copia del hash conserva
 * su nombre accesible y anuncia el resultado.
 * ## Responsive
 * La región de la tabla desplaza horizontalmente en pantallas estrechas sin cortar acciones;
 * el nombre del modelo rompe línea y la versión queda debajo.
 */
export function ModelosTabla({ modelos, onActivar, ocupada }: ModelosTablaProps) {
  return (
    <Table caption="Versiones registradas de modelos de IA" containerClassName="rounded-none">
      <TableHeader>
        <TableRow>
          <TableHead>Modelo y versión</TableHead>
          <TableHead>SHA-256</TableHead>
          <TableHead>Fecha de registro</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {modelos.map((modelo) => (
          <TableRow key={modelo.id} className="h-14">
            <TableCell className="px-3 py-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{modelo.nombre}</span>
                <span className="text-small text-muted-foreground">
                  {versionMostrada(modelo.version)}
                </span>
              </div>
            </TableCell>
            <TableCell className="px-3 py-2">
              <HashCopiable
                hash={modelo.hash_pesos}
                etiqueta={`${modelo.nombre} ${versionMostrada(modelo.version)}`}
              />
            </TableCell>
            <TableCell className="px-3 py-2">{fechaDeRegistro(modelo.creado_en)}</TableCell>
            <TableCell className="px-3 py-2">
              <StatusBadge kind="user" status={modelo.activo ? 'Activo' : 'Inactivo'} compact />
            </TableCell>
            <TableCell className="px-3 py-2">
              {modelo.activo ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-brand hover:text-brand"
                  onClick={() => onActivar(modelo)}
                  disabled={ocupada}
                >
                  Activar
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
