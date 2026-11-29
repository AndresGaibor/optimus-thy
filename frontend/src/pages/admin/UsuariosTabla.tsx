import { Copy, Pencil, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import type { OrdenUsuarios, Usuario } from '../../api/usuarios';
import { RolesTexto } from './RolesTexto';
import { useEsMovil } from './useEsMovil';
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
  const movil = useEsMovil();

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
      <Table
        caption="Listado de usuarios"
        className="table-fixed"
        containerClassName="rounded-none"
      >
        <TableHeader>
          <TableRow>
            <EncabezadoOrdenable
              campo="nombre"
              etiqueta="Usuario"
              orden={orden}
              direccion={direccion}
              onOrden={onOrden}
              className="sm:w-(--table-col-user)"
            />
            <TableHead className="hidden w-(--table-col-institucion) sm:table-cell">
              Institución
            </TableHead>
            <TableHead className="hidden w-(--table-col-roles) sm:table-cell">Roles</TableHead>
            <EncabezadoOrdenable
              campo="estado"
              etiqueta="Estado"
              orden={orden}
              direccion={direccion}
              onOrden={onOrden}
              className="hidden w-(--table-col-estado) sm:table-cell"
            />
            <TableHead className="w-10 px-1 sm:w-(--table-col-acciones-usuarios) sm:px-2">
              <span className="sr-only sm:not-sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usuarios.map((usuario) => {
            const esLaPropiaCuenta = Boolean(correoSesion && usuario.correo === correoSesion);
            const roles = (usuario.roles || []).map(obtenerEtiquetaRol);
            const estadoEnCurso = cambiandoEstadoId === usuario.id;
            return (
              <TableRow key={usuario.id}>
                <TableCell className="py-2 align-middle">
                  <span
                    className="block break-words text-sm font-medium text-foreground"
                    title={usuario.nombre || 'Sin nombre'}
                  >
                    {usuario.nombre || 'Sin nombre'}
                  </span>
                  <span
                    className="block break-words text-small text-muted-foreground"
                    title={usuario.correo}
                  >
                    {usuario.correo}
                  </span>
                  <div className="mt-1 flex flex-col gap-1 sm:hidden">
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
                <TableCell className="hidden py-2 align-middle sm:table-cell">
                  <span className="block break-words text-foreground">
                    {usuario.institucion?.nombre || 'Sin institución'}
                  </span>
                </TableCell>
                <TableCell className="hidden py-2 align-middle sm:table-cell">
                  <RolesTexto roles={roles} />
                </TableCell>
                <TableCell className="hidden py-2 align-middle sm:table-cell">
                  <StatusBadge
                    kind="user"
                    status={usuario.activo ? 'Activo' : 'Inactivo'}
                    compact
                  />
                </TableCell>
                <TableCell className="px-0.5 py-2 align-middle">
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditar(usuario)}
                      aria-label={`Editar usuario ${usuario.correo}`}
                      className="hidden whitespace-nowrap text-primary hover:text-primary sm:inline-flex"
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                      Editar
                    </Button>
                    <ActionsMenu
                      label={`Acciones de ${usuario.correo}`}
                      busy={estadoEnCurso}
                      items={[
                        ...(movil
                          ? [
                              {
                                label: 'Editar',
                                accessibleLabel: `Editar usuario ${usuario.correo}`,
                                icon: Pencil,
                                onSelect: () => onEditar(usuario),
                              },
                            ]
                          : []),
                        {
                          label: 'Gestionar roles',
                          accessibleLabel: `Gestionar roles de ${usuario.correo}`,
                          icon: ShieldCheck,
                          onSelect: () => onRoles(usuario),
                        },
                        {
                          label: 'Copiar correo',
                          accessibleLabel: `Copiar correo de ${usuario.correo}`,
                          icon: Copy,
                          onSelect: () => void copiarCorreo(usuario.correo),
                        },
                        {
                          label: usuario.activo ? 'Desactivar usuario' : 'Activar usuario',
                          accessibleLabel: `${usuario.activo ? 'Desactivar' : 'Activar'} usuario ${usuario.correo}`,
                          icon: usuario.activo ? UserX : UserCheck,
                          tone: usuario.activo ? 'danger' : 'default',
                          separatorBefore: true,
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
