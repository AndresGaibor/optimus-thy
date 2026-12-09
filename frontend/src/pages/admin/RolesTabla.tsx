import { Check } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { Checkbox } from '../../design-system/components/atoms/Checkbox';
import { Label } from '../../design-system/components/atoms/Label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system/components/atoms/Table';
import type { Permiso, RolMatriz } from '../../api/roles';
import { cn } from '../../design-system';
import { mapBackendRoleToUi, ROLE_LABEL } from '../../session/roles';
import {
  cambiosDeRol,
  etiquetaGrupo,
  grupoDePermiso,
  ordenDeGrupo,
  permisosFiltrados,
} from './rolesPermisos';

function etiquetaRol(rol: RolMatriz): string {
  const rolUi = mapBackendRoleToUi(rol.nombre);
  return rolUi ? ROLE_LABEL[rolUi] : rol.nombre;
}

export interface RolesTablaProps {
  roles: RolMatriz[];
  permisos: Permiso[];
  seleccion: Record<string, string[]>;
  /** Selección confirmada por el servidor; permite marcar cambios pendientes. */
  original?: Record<string, string[]>;
  onAlternar: (rolId: string, codigo: string) => void;
  /** Texto para filtrar por descripción o código del permiso. */
  busqueda?: string;
  /** Prefijo del grupo funcional que se muestra; vacío para todos. */
  grupo?: string;
}

/**
 * Matriz de permisos agrupada por recurso, con casillas por rol.
 *
 * ## Cuándo usarlo
 * En Roles y permisos, como superficie única de edición de la matriz.
 * ## Cuándo no usarlo
 * No para listar usuarios ni para permisos de un solo rol.
 * ## Anatomía
 * Encabezado adhesivo con el nombre y el recuento de cada rol, filas de grupo funcional,
 * filas de permiso con casilla editable, marca fija o guion, y resaltado de cambios pendientes.
 * ## Accesibilidad
 * La tabla se nombra con `caption`; cada casilla incluye permiso y rol en su nombre; los grupos
 * usan encabezados `scope="colgroup"`; los cambios añaden texto, no solo color.
 * ## Responsive
 * La región desplaza en horizontal cuando la tabla no cabe. Desde `lg` el encabezado queda
 * adherido al desplazar la página; en pantallas estrechas se mantiene solo el desplazamiento.
 */
export function RolesTabla({
  roles,
  permisos,
  seleccion,
  original = {},
  onAlternar,
  busqueda = '',
  grupo = '',
}: RolesTablaProps) {
  const grupos = useMemo(() => {
    const mapa = new Map<string, { etiqueta: string; permisos: Permiso[] }>();
    for (const permiso of permisosFiltrados(permisos, busqueda, grupo)) {
      const prefijo = grupoDePermiso(permiso.codigo);
      const actual = mapa.get(prefijo) ?? { etiqueta: etiquetaGrupo(prefijo), permisos: [] };
      actual.permisos.push(permiso);
      mapa.set(prefijo, actual);
    }
    return [...mapa.entries()]
      .sort(([a], [b]) => {
        const diferencia = ordenDeGrupo(a) - ordenDeGrupo(b);
        return diferencia !== 0
          ? diferencia
          : etiquetaGrupo(a).localeCompare(etiquetaGrupo(b), 'es');
      })
      .map(([, bloque]) => bloque);
  }, [permisos, busqueda, grupo]);

  return (
    <Table
      caption="Matriz de permisos por rol"
      containerClassName="rounded-none lg:overflow-visible"
    >
      <TableHeader>
        <TableRow>
          <TableHead className="bg-surface-subtle lg:sticky lg:top-0 lg:z-20">Permiso</TableHead>
          {roles.map((rol) => {
            const cambios = cambiosDeRol(rol.id, original, seleccion);
            return (
              <TableHead
                key={rol.id}
                className="w-40 bg-surface-subtle text-center lg:sticky lg:top-0 lg:z-10"
              >
                <span className="block">{etiquetaRol(rol)}</span>
                <span className="block text-caption font-normal text-muted-foreground">
                  {(seleccion[rol.id] ?? []).length}{' '}
                  {(seleccion[rol.id] ?? []).length === 1 ? 'asignado' : 'asignados'}
                  {cambios > 0 ? ` · ${cambios} ${cambios === 1 ? 'cambio' : 'cambios'}` : ''}
                </span>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {grupos.length === 0 ? (
          <TableRow>
            <TableCell
              colSpan={1 + roles.length}
              className="py-10 text-center text-sm text-muted-foreground"
            >
              No hay permisos que coincidan con los filtros.
            </TableCell>
          </TableRow>
        ) : null}
        {grupos.map((bloque) => (
          <Fragment key={bloque.etiqueta}>
            <TableRow className="bg-border-subtle/60 hover:bg-border-subtle/60">
              <TableHead
                scope="colgroup"
                colSpan={1 + roles.length}
                className="py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
              >
                <span>{bloque.etiqueta}</span>
                <span className="ml-2 font-normal normal-case">
                  {bloque.permisos.length} {bloque.permisos.length === 1 ? 'permiso' : 'permisos'}
                </span>
              </TableHead>
            </TableRow>
            {bloque.permisos.map((permiso) => (
              <TableRow key={permiso.codigo}>
                <TableCell className="py-1">
                  <span className="block font-medium text-foreground" title={permiso.codigo}>
                    {permiso.descripcion ?? 'Permiso sin descripción'}
                    <span className="sr-only"> ({permiso.codigo})</span>
                  </span>
                </TableCell>
                {roles.map((rol) => {
                  const aplica = (rol.asignables ?? []).includes(permiso.codigo);
                  const fijo = (rol.permisos ?? []).includes(permiso.codigo);
                  const marcado = (seleccion[rol.id] ?? []).includes(permiso.codigo);
                  const cambiado =
                    aplica && (original[rol.id] ?? []).includes(permiso.codigo) !== marcado;
                  return (
                    <TableCell key={`${rol.id}-${permiso.codigo}`} className="py-1 text-center">
                      {aplica ? (
                        <Label
                          className={cn(
                            'mx-auto flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-control',
                            cambiado && 'bg-warning/10 ring-1 ring-warning/40',
                          )}
                        >
                          <Checkbox
                            checked={marcado}
                            onChange={() => onAlternar(rol.id, permiso.codigo)}
                            aria-label={`Permiso «${permiso.descripcion ?? permiso.codigo}» para ${etiquetaRol(rol)}${cambiado ? ', cambio sin guardar' : ''}`}
                          />
                        </Label>
                      ) : fijo ? (
                        <span
                          role="img"
                          className="mx-auto flex min-h-7 min-w-7 items-center justify-center text-success"
                          aria-label={`Permiso fijo «${permiso.descripcion ?? permiso.codigo}» para ${etiquetaRol(rol)}`}
                        >
                          <Check aria-hidden="true" className="size-4" />
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          <span className="sr-only">No aplica</span>
                          <span aria-hidden="true">—</span>
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
