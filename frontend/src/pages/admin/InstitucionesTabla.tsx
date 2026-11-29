import { Pencil, Power, PowerOff } from 'lucide-react';
import {
  ActionsMenu,
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { InstitucionAdmin } from '../../api/instituciones';
import { useEsMovil } from './useEsMovil';

export interface InstitucionesTablaProps {
  instituciones: InstitucionAdmin[];
  onEditar: (institucion: InstitucionAdmin) => void;
  onActivar: (institucion: InstitucionAdmin) => void;
  onSolicitarDesactivar: (institucion: InstitucionAdmin) => void;
}

/** Listado de instituciones con edición y cambio de estado. */
export function InstitucionesTabla({
  instituciones,
  onEditar,
  onActivar,
  onSolicitarDesactivar,
}: InstitucionesTablaProps) {
  const movil = useEsMovil();

  return (
    <Table
      caption="Listado de instituciones"
      className="table-fixed"
      containerClassName="rounded-none"
    >
      <TableHeader>
        <TableRow>
          <TableHead>Institución</TableHead>
          <TableHead className="hidden w-32 text-right sm:table-cell">Usuarios activos</TableHead>
          <TableHead className="w-28">Estado</TableHead>
          <TableHead className="w-28 px-2 sm:w-32">
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {instituciones.map((institucion) => (
          <TableRow key={institucion.id}>
            <TableCell className="py-2">
              <div className="flex flex-col gap-0.5">
                <span className="break-words text-body font-medium text-foreground">
                  {institucion.nombre}
                </span>
                <span className="text-small text-muted-foreground">{institucion.codigo}</span>
                <span className="text-small text-muted-foreground sm:hidden">
                  {institucion.usuarios_activos} usuarios activos
                </span>
              </div>
            </TableCell>
            <TableCell className="hidden py-2 text-right tabular-nums sm:table-cell">
              {institucion.usuarios_activos}
            </TableCell>
            <TableCell className="py-2">
              <StatusBadge
                kind="user"
                status={institucion.activa ? 'Activo' : 'Inactivo'}
                compact
              />
            </TableCell>
            <TableCell className="px-0.5 py-2">
              <div className="flex items-center justify-end gap-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onEditar(institucion)}
                  aria-label={`Editar institución ${institucion.codigo}`}
                  className="hidden whitespace-nowrap text-primary hover:text-primary sm:inline-flex"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Editar
                </Button>
                <ActionsMenu
                  label={`Acciones de ${institucion.nombre}`}
                  items={[
                    ...(movil
                      ? [
                          {
                            label: 'Editar',
                            accessibleLabel: `Editar institución ${institucion.codigo}`,
                            icon: Pencil,
                            onSelect: () => onEditar(institucion),
                          },
                        ]
                      : []),
                    institucion.activa
                      ? {
                          label: 'Desactivar',
                          accessibleLabel: `Desactivar institución ${institucion.codigo}`,
                          icon: PowerOff,
                          tone: 'danger' as const,
                          onSelect: () => onSolicitarDesactivar(institucion),
                        }
                      : {
                          label: 'Activar',
                          accessibleLabel: `Activar institución ${institucion.codigo}`,
                          icon: Power,
                          onSelect: () => onActivar(institucion),
                        },
                  ]}
                />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
