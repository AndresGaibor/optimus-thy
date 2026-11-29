import type { OrdenUsuarios, Usuario } from '../../api/usuarios';
import { Button } from '../../design-system/components/atoms/Button';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { UsuariosTabla, type UsuariosTablaProps } from './UsuariosTabla';
import type { CampoOrdenable } from './UsuariosEncabezadoOrdenable';

export interface UsuariosContenidoProps {
  cargando: boolean;
  error: string | null;
  usuarios: Usuario[];
  hayFiltrosActivos: boolean;
  onReintentar: () => void;
  onLimpiarFiltros: () => void;
  orden: OrdenUsuarios;
  direccion: 'asc' | 'desc';
  onOrden: (campo: CampoOrdenable) => void;
  onCambiarEstado: UsuariosTablaProps['onCambiarEstado'];
  onEditar: UsuariosTablaProps['onEditar'];
  onRoles: UsuariosTablaProps['onRoles'];
  errorEstado: string | null;
  avisoEstado: string;
  correoSesion?: string | undefined;
  cambiandoEstadoId: string | null;
}

/** Estados de carga, error, vacío y tabla del listado de usuarios. */
export function UsuariosContenido({
  cargando,
  error,
  usuarios,
  hayFiltrosActivos,
  onReintentar,
  onLimpiarFiltros,
  orden,
  direccion,
  onOrden,
  onCambiarEstado,
  onEditar,
  onRoles,
  errorEstado,
  avisoEstado,
  correoSesion,
  cambiandoEstadoId,
}: UsuariosContenidoProps) {
  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner aria-label="Cargando usuarios" />
      </div>
    );
  }

  if (error) {
    return (
      <Callout tone="danger" title="Error">
        <div className="flex flex-col gap-3">
          <p>{error}</p>
          <div>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </div>
      </Callout>
    );
  }

  if (usuarios.length === 0) {
    return (
      <EmptyState
        as="h2"
        title={hayFiltrosActivos ? 'Sin resultados' : 'Sin usuarios'}
        description={
          hayFiltrosActivos
            ? 'Ningún usuario coincide con los filtros aplicados.'
            : 'Todavía no hay usuarios registrados.'
        }
        {...(hayFiltrosActivos
          ? {
              action: (
                <Button variant="secondary" size="sm" onClick={onLimpiarFiltros}>
                  Limpiar filtros
                </Button>
              ),
            }
          : {})}
      />
    );
  }

  return (
    <UsuariosTabla
      usuarios={usuarios}
      orden={orden}
      direccion={direccion}
      onOrden={onOrden}
      onCambiarEstado={onCambiarEstado}
      onEditar={onEditar}
      onRoles={onRoles}
      errorEstado={errorEstado}
      avisoEstado={avisoEstado}
      correoSesion={correoSesion}
      cambiandoEstadoId={cambiandoEstadoId}
    />
  );
}
