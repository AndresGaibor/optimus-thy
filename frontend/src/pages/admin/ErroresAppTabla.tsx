import { Eye } from 'lucide-react';
import type { ErrorAppGrupo } from '../../api/observabilidad';
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import { fechaHora } from '../../lib/fecha';

export interface ErroresAppTablaProps {
  errores: ErrorAppGrupo[];
  onVerDetalle: (error: ErrorAppGrupo) => void;
}

/** Listado agrupado de errores: una fila por huella, con acceso al detalle lateral. */
export function ErroresAppTabla({ errores, onVerDetalle }: ErroresAppTablaProps) {
  return (
    <Table caption="Errores de la aplicación">
      <TableHeader>
        <TableRow>
          <TableHead className="w-40 whitespace-nowrap">Última vez</TableHead>
          <TableHead>Error</TableHead>
          <TableHead className="w-48">Ruta</TableHead>
          <TableHead className="w-24 text-right">Ocurrencias</TableHead>
          <TableHead className="w-28">Estado</TableHead>
          <TableHead className="w-16 text-right">
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {errores.map((error) => {
          const fecha = fechaHora(error.ultima_en) ?? '—';
          const titulo = error.tipo ? `${error.tipo}: ${error.mensaje}` : error.mensaje;
          return (
            <TableRow key={error.huella}>
              <TableCell className="whitespace-nowrap tabular-nums">{fecha}</TableCell>
              <TableCell className="max-w-64">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-2">
                    <Badge tone={error.origen === 'backend' ? 'info' : 'neutral'}>
                      {error.origen === 'backend' ? 'Backend' : 'Frontend'}
                    </Badge>
                    {error.tipo ? (
                      <span className="truncate font-medium text-foreground">{error.tipo}</span>
                    ) : null}
                  </span>
                  <span className="line-clamp-2 break-words text-muted-foreground">
                    {error.mensaje}
                  </span>
                </div>
              </TableCell>
              <TableCell className="max-w-48 truncate" title={error.ruta ?? undefined}>
                {error.ruta ?? '—'}
              </TableCell>
              <TableCell className="text-right tabular-nums">{error.ocurrencias}</TableCell>
              <TableCell>
                <Badge tone={error.resuelto ? 'success' : 'warning'}>
                  {error.resuelto ? 'Resuelto' : 'Pendiente'}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Ver detalle de «${titulo}»`}
                  onClick={() => onVerDetalle(error)}
                >
                  <Eye aria-hidden="true" className="size-4" />
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
