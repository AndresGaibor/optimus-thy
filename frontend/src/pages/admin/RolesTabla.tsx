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
import { mapBackendRoleToUi, ROLE_LABEL } from '../../session/roles';

const GRUPOS: Record<string, string> = {
  ajustes: 'Ajustes',
  auditoria: 'Auditoría',
  caso: 'Casos',
  documento: 'Documentos',
  ficha: 'Ficha clínica',
  imagen: 'Imágenes',
  inferencia: 'Inferencia',
  investigacion: 'Investigación',
  paciente: 'Pacientes',
  reporte: 'Reportes',
  rol: 'Roles',
  usuario: 'Usuarios',
};

function etiquetaRol(rol: RolMatriz): string {
  const rolUi = mapBackendRoleToUi(rol.nombre);
  return rolUi ? ROLE_LABEL[rolUi] : rol.nombre;
}

export interface RolesTablaProps {
  roles: RolMatriz[];
  permisos: Permiso[];
  seleccion: Record<string, string[]>;
  onAlternar: (rolId: string, codigo: string) => void;
  /** Texto para filtrar por descripción o código del permiso. */
  busqueda?: string;
}

/** Matriz de permisos agrupada por recurso, con casillas por rol. */
export function RolesTabla({
  roles,
  permisos,
  seleccion,
  onAlternar,
  busqueda = '',
}: RolesTablaProps) {
  const grupos = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase('es');
    const mapa = new Map<string, { etiqueta: string; permisos: Permiso[] }>();
    for (const permiso of permisos) {
      if (
        termino &&
        !`${permiso.descripcion ?? ''} ${permiso.codigo}`.toLocaleLowerCase('es').includes(termino)
      ) {
        continue;
      }
      const prefijo = permiso.codigo.split(/[.:]/)[0] ?? permiso.codigo;
      const grupo = mapa.get(prefijo) ?? { etiqueta: GRUPOS[prefijo] ?? prefijo, permisos: [] };
      grupo.permisos.push(permiso);
      mapa.set(prefijo, grupo);
    }
    return [...mapa.values()].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'));
  }, [permisos, busqueda]);

  return (
    <Table caption="Matriz de permisos por rol">
      <TableHeader>
        <TableRow>
          <TableHead className="sticky top-0 z-10 bg-background">Permiso</TableHead>
          {roles.map((rol) => (
            <TableHead key={rol.id} className="sticky top-0 z-10 w-36 bg-background text-center">
              <span className="block">{etiquetaRol(rol)}</span>
              <span className="block text-caption font-normal text-muted-foreground">
                {rol.permisos.length} permisos
              </span>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {grupos.length === 0 ? (
          <TableRow>
            <TableCell
              colSpan={1 + roles.length}
              className="py-10 text-center text-sm text-muted-foreground"
            >
              No hay permisos que coincidan con la búsqueda.
            </TableCell>
          </TableRow>
        ) : null}
        {grupos.map((grupo) => (
          <Fragment key={grupo.etiqueta}>
            <TableRow className="bg-border-subtle/60 hover:bg-border-subtle/60">
              <TableCell
                colSpan={1 + roles.length}
                className="py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {grupo.etiqueta}
              </TableCell>
            </TableRow>
            {grupo.permisos.map((permiso) => (
              <TableRow key={permiso.codigo}>
                <TableCell className="py-3">
                  <span className="block font-medium text-foreground" title={permiso.codigo}>
                    {permiso.descripcion ?? 'Permiso sin descripción'}
                    <span className="sr-only"> ({permiso.codigo})</span>
                  </span>
                </TableCell>
                {roles.map((rol) => {
                  const aplica = (rol.asignables ?? []).includes(permiso.codigo);
                  const fijo = (rol.permisos ?? []).includes(permiso.codigo);
                  const marcado = (seleccion[rol.id] ?? []).includes(permiso.codigo);
                  return (
                    <TableCell key={`${rol.id}-${permiso.codigo}`} className="py-3 text-center">
                      {aplica ? (
                        <Label className="mx-auto flex min-h-7 min-w-7 cursor-pointer items-center justify-center">
                          <Checkbox
                            checked={marcado}
                            onChange={() => onAlternar(rol.id, permiso.codigo)}
                            aria-label={`Permiso «${permiso.descripcion ?? permiso.codigo}» para ${etiquetaRol(rol)}`}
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
