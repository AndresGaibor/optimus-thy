import type { InstitucionAdmin } from '../../api/instituciones';
import { Button } from '../../design-system/components/atoms/Button';
import { Select } from '../../design-system/components/atoms/Select';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import { SearchInput } from '../../design-system/components/molecules/SearchInput';
import { DataPanel } from '../../design-system/components/organisms/DataPanel';
import { InstitucionesTabla } from './InstitucionesTabla';

export interface InstitucionesListadoProps {
  cargando: boolean;
  errorCarga: string | null;
  onReintentar: () => void;
  instituciones: InstitucionAdmin[];
  filtradas: InstitucionAdmin[];
  hayFiltros: boolean;
  activas: number;
  inactivas: number;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  filtroEstado: '' | 'activa' | 'inactiva';
  onFiltroEstado: (valor: '' | 'activa' | 'inactiva') => void;
  onLimpiarFiltros: () => void;
  onCrear: () => void;
  onEditar: (institucion: InstitucionAdmin) => void;
  onActivar: (institucion: InstitucionAdmin) => void;
  onSolicitarDesactivar: (institucion: InstitucionAdmin) => void;
}

/**
 * Listado de instituciones con búsqueda, estado y acciones.
 *
 * ## Cuándo usarlo
 * Solo dentro de la página de Instituciones, como superficie del listado.
 * ## Cuándo no usarlo
 * No para otras entidades ni para administrar usuarios.
 * ## Anatomía
 * Carga, error con reintento, o panel con filtros, tabla, estados vacíos y recuentos.
 * ## Accesibilidad
 * Conserva etiquetas de filtros, nombre de tabla y acciones; el error se anuncia con `alert`.
 * ## Responsive
 * Los filtros se apilan en móvil; la tabla desplaza en horizontal cuando no cabe.
 */
export function InstitucionesListado({
  cargando,
  errorCarga,
  onReintentar,
  instituciones,
  filtradas,
  hayFiltros,
  activas,
  inactivas,
  busqueda,
  onBusqueda,
  filtroEstado,
  onFiltroEstado,
  onLimpiarFiltros,
  onCrear,
  onEditar,
  onActivar,
  onSolicitarDesactivar,
}: InstitucionesListadoProps) {
  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner aria-label="Cargando instituciones" />
      </div>
    );
  }

  if (errorCarga) {
    return (
      <Callout tone="danger" title="No se pudieron cargar las instituciones" role="alert">
        <div className="flex flex-col gap-3">
          <p>{errorCarga}</p>
          <div>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </div>
      </Callout>
    );
  }

  return (
    <DataPanel
      filters={
        <FilterBar
          label="Filtros de instituciones"
          className="border-0 bg-transparent p-0"
          {...(hayFiltros ? { onReset: onLimpiarFiltros } : {})}
        >
          <SearchInput
            label="Buscar institución por nombre o código"
            value={busqueda}
            onChange={(evento) => onBusqueda(evento.target.value)}
            placeholder="Nombre o código"
            containerClassName="min-w-0 flex-1 sm:max-w-sm"
            onClear={() => onBusqueda('')}
          />
          <Select
            aria-label="Estado de la institución"
            value={filtroEstado}
            containerClassName="w-full sm:w-44"
            onChange={(evento) => onFiltroEstado(evento.target.value as '' | 'activa' | 'inactiva')}
          >
            <option value="">Todos los estados</option>
            <option value="activa">Activas</option>
            <option value="inactiva">Inactivas</option>
          </Select>
        </FilterBar>
      }
      footer={
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1 text-small text-muted-foreground">
          <p>
            {hayFiltros ? `${filtradas.length} de ${instituciones.length}` : instituciones.length}{' '}
            {instituciones.length === 1 ? 'institución' : 'instituciones'}
          </p>
          <p aria-hidden="true">·</p>
          <p>
            {activas} {activas === 1 ? 'activa' : 'activas'}
          </p>
          <p aria-hidden="true">·</p>
          <p>
            {inactivas} {inactivas === 1 ? 'inactiva' : 'inactivas'}
          </p>
        </div>
      }
    >
      {filtradas.length > 0 ? (
        <InstitucionesTabla
          instituciones={filtradas}
          onEditar={onEditar}
          onActivar={onActivar}
          onSolicitarDesactivar={onSolicitarDesactivar}
        />
      ) : (
        <div className="p-4">
          <EmptyState
            as="h2"
            title={instituciones.length === 0 ? 'Sin instituciones' : 'Sin coincidencias'}
            description={
              instituciones.length === 0
                ? 'Todavía no hay instituciones registradas.'
                : 'Ajusta la búsqueda o el estado para ver otras instituciones.'
            }
            action={
              instituciones.length === 0 ? (
                <Button variant="secondary" size="sm" onClick={onCrear}>
                  Nueva institución
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={onLimpiarFiltros}>
                  Limpiar filtros
                </Button>
              )
            }
          />
        </div>
      )}
    </DataPanel>
  );
}
