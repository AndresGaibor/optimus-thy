import { useState } from 'react';
import type { OrdenUsuarios, Usuario } from '../../api/usuarios';
import { Button } from '../../design-system/components/atoms/Button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system/components/atoms/Table';
import { ActionsMenu } from '../../design-system/components/molecules/ActionsMenu';
import { Callout } from '../../design-system/components/molecules/Callout';
import { StatusBadge } from '../../design-system/components/molecules/StatusBadge';
import { obtenerEtiquetaRol } from './etiquetas-rol';
import { EncabezadoOrdenable, type CampoOrdenable } from './UsuariosEncabezadoOrdenable';

export interface UsuariosTablaProps {
  usuarios: Usuario[];
  orden: OrdenUsuarios;
  direccion: 'asc' | 'desc';
  onOrden: (campo: CampoOrdenable) => void;
  onCambiarEstado: (usuario: Usuario) => void;
  onEditar: (usuario: Usuario) => void;
  onRoles: (usuario: Usuario) => void;
  errorEstado: string | null;
  avisoEstado: string;
  /** Correo de la cuenta con la sesión activa; no puede desactivarse a sí misma. */
  correoSesion?: string | undefined;
  /** Identificador del usuario con un cambio de estado en curso. */
  cambiandoEstadoId?: string | null;
}

/** Roles como texto: cada uno es un elemento propio, así el salto ocurre entre roles. */
function RolesTexto({ roles }: { roles: string[] }) {
  return (
    <span className="flex flex-wrap gap-x-1 gap-y-1 text-sm text-foreground">
      {roles.map((rol, indice) => (
        // El punto viaja con su rol: al cortar línea queda al final, nunca suelto al inicio.
        <span key={rol} className="whitespace-nowrap">
          {rol}
          {indice < roles.length - 1 ? ' · ' : ''}
        </span>
      ))}
    </span>
  );
}

/** Tabla del listado con edición directa y acciones secundarias agrupadas en menú. */
export function UsuariosTabla({
  usuarios,
  orden,
  direccion,
  onOrden,
  onCambiarEstado,
  onEditar,
  onRoles,
  errorEstado,
  avisoEstado,
  correoSesion,
  cambiandoEstadoId = null,
}: UsuariosTablaProps) {
  const [copiado, setCopiado] = useState<string | null>(null);

  const copiarCorreo = async (correo: string) => {
    try {
      await navigator.clipboard.writeText(correo);
      setCopiado(correo);
      window.setTimeout(() => setCopiado((actual) => (actual === correo ? null : actual)), 2000);
    } catch {
      setCopiado(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {errorEstado ? (
        <Callout tone="danger" role="alert" title="No se cambió el estado">
          <p>{errorEstado}</p>
        </Callout>
      ) : null}
      <p role="status" className="sr-only">
        {copiado ? `Correo ${copiado} copiado.` : avisoEstado}
      </p>
      <Table caption="Listado de usuarios" className="table-fixed">
        <TableHeader>
          <TableRow>
            <EncabezadoOrdenable
              campo="nombre"
              etiqueta="Usuario"
              orden={orden}
              direccion={direccion}
              onOrden={onOrden}
              className="w-full sm:w-(--table-col-user)"
            />
            <TableHead className="hidden sm:table-cell sm:w-(--table-col-institucion)">
              Institución
            </TableHead>
            <TableHead className="hidden sm:table-cell sm:w-(--table-col-roles)">Roles</TableHead>
            <EncabezadoOrdenable
              campo="estado"
              etiqueta="Estado"
              orden={orden}
              direccion={direccion}
              onOrden={onOrden}
              className="hidden sm:table-cell sm:w-(--table-col-estado)"
            />
            <TableHead className="w-32 px-2">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usuarios.map((usuario) => {
            const esLaPropiaCuenta = Boolean(correoSesion && usuario.correo === correoSesion);
            const roles = (usuario.roles || []).map(obtenerEtiquetaRol);
            const estadoEnCurso = cambiandoEstadoId === usuario.id;
            return (
              <TableRow key={usuario.id}>
                <TableCell className="max-w-0 py-2 align-middle">
                  <span
                    className="block truncate text-sm font-medium text-foreground"
                    title={usuario.nombre || 'Sin nombre'}
                  >
                    {usuario.nombre || 'Sin nombre'}
                  </span>
                  <span
                    className="block truncate text-small text-muted-foreground"
                    title={usuario.correo}
                  >
                    {usuario.correo}
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 sm:hidden">
                    <span className="break-words text-small text-muted-foreground">
                      {usuario.institucion?.nombre || 'Sin institución'}
                    </span>
                    <RolesTexto roles={roles} />
                    <StatusBadge
                      kind="user"
                      status={usuario.activo ? 'Activo' : 'Inactivo'}
                      compact
                    />
                  </div>
                </TableCell>
                <TableCell className="hidden max-w-0 py-4 align-middle sm:table-cell">
                  <span
                    className="block truncate text-foreground"
                    title={usuario.institucion?.nombre || 'Sin institución'}
                  >
                    {usuario.institucion?.nombre || 'Sin institución'}
                  </span>
                </TableCell>
                <TableCell className="hidden py-4 align-middle sm:table-cell">
                  <RolesTexto roles={roles} />
                </TableCell>
                <TableCell className="hidden py-4 align-middle sm:table-cell">
                  <StatusBadge
                    kind="user"
                    status={usuario.activo ? 'Activo' : 'Inactivo'}
                    compact
                  />
                </TableCell>
                <TableCell className="px-2 py-2 align-middle">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditar(usuario)}
                      aria-label={`Editar usuario ${usuario.correo}`}
                      className="whitespace-nowrap"
                    >
                      Editar
                    </Button>
                    <ActionsMenu
                      label={`Acciones de ${usuario.correo}`}
                      busy={estadoEnCurso}
                      items={[
                        {
                          label: `Gestionar roles de ${usuario.correo}`,
                          onSelect: () => onRoles(usuario),
                        },
                        {
                          label: `Copiar correo de ${usuario.correo}`,
                          onSelect: () => void copiarCorreo(usuario.correo),
                        },
                        {
                          label: `${usuario.activo ? 'Desactivar' : 'Activar'} usuario ${usuario.correo}`,
                          tone: usuario.activo ? 'danger' : 'default',
                          disabled: esLaPropiaCuenta || estadoEnCurso,
                          title: esLaPropiaCuenta
                            ? 'No puedes desactivar tu propia cuenta'
                            : estadoEnCurso
                              ? 'Cambiando el estado del usuario'
                              : undefined,
                          onSelect: () => onCambiarEstado(usuario),
                        },
                      ]}
                    />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
