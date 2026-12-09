import { Check } from 'lucide-react';
import type { MatrizRoles } from '../../api/roles';
import { Button } from '../../design-system/components/atoms/Button';
import { Select } from '../../design-system/components/atoms/Select';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import { SearchInput } from '../../design-system/components/molecules/SearchInput';
import { DataPanel } from '../../design-system/components/organisms/DataPanel';
import { RolesTabla } from './RolesTabla';

export interface RolesContenidoProps {
  cargando: boolean;
  error: string | null;
  matriz: MatrizRoles | null;
  seleccion: Record<string, string[]>;
  original: Record<string, string[]>;
  onAlternar: (rolId: string, codigo: string) => void;
  onReintentar: () => void;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  grupo: string;
  onGrupo: (valor: string) => void;
  grupos: { valor: string; etiqueta: string }[];
  permisosVisibles: number;
  cambios: number;
  hayCambios: boolean;
  onLimpiarFiltros: () => void;
}

/**
 * Cuerpo de Roles y permisos: carga, error, vacío o la matriz editable con sus filtros.
 *
 * ## Cuándo usarlo
 * Solo desde la página de Roles y permisos, como superficie única de la matriz.
 * ## Cuándo no usarlo
 * No para otras pantallas ni para listar usuarios.
 * ## Anatomía
 * Indicador de carga, error con reintento, estado sin roles o panel con búsqueda, filtro por
 * grupo, resumen, matriz de permisos y leyenda de marcas.
 * ## Accesibilidad
 * Conserva el nombre de la tabla, las etiquetas de los filtros y el anuncio del error; los
 * botones mantienen foco y teclado.
 * ## Responsive
 * Los filtros se apilan y la matriz decide su desplazamiento horizontal.
 */
export function RolesContenido({
  cargando,
  error,
  matriz,
  seleccion,
  original,
  onAlternar,
  onReintentar,
  busqueda,
  onBusqueda,
  grupo,
  onGrupo,
  grupos,
  permisosVisibles,
  cambios,
  hayCambios,
  onLimpiarFiltros,
}: RolesContenidoProps) {
  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner aria-label="Cargando matriz de permisos" />
      </div>
    );
  }

  if (error && !matriz) {
    return (
      <Callout tone="danger" title="Error">
        <div className="flex flex-col items-start gap-3">
          <p>{error}</p>
          <Button variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </Button>
        </div>
      </Callout>
    );
  }

  if (!matriz || matriz.roles.length === 0) {
    return (
      <EmptyState
        as="h2"
        title="Sin roles"
        description="No hay roles configurados en el sistema."
      />
    );
  }

  const hayFiltros = busqueda !== '' || grupo !== '';

  return (
    <DataPanel
      filters={
        <FilterBar
          label="Filtros de la matriz de permisos"
          className="border-0 bg-transparent p-0"
          {...(hayFiltros ? { onReset: onLimpiarFiltros } : {})}
        >
          <SearchInput
            label="Buscar permiso por nombre o código"
            value={busqueda}
            onChange={(evento) => onBusqueda(evento.target.value)}
            placeholder="Buscar permiso o código"
            containerClassName="min-w-0 flex-1 sm:max-w-sm"
            onClear={() => onBusqueda('')}
          />
          <Select
            aria-label="Grupo de permisos"
            value={grupo}
            containerClassName="w-full sm:w-52"
            onChange={(evento) => onGrupo(evento.target.value)}
          >
            <option value="">Todos los grupos</option>
            {grupos.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </Select>
          <p className="text-small text-muted-foreground sm:ml-auto">
            {matriz.roles.length} roles ·{' '}
            {hayFiltros
              ? `${permisosVisibles} de ${matriz.permisos.length}`
              : matriz.permisos.length}{' '}
            {matriz.permisos.length === 1 ? 'permiso' : 'permisos'}
            {hayCambios ? ` · ${cambios} sin guardar` : ''}
          </p>
        </FilterBar>
      }
      footer={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-small text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border border-input" />
            Casilla editable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check aria-hidden="true" className="size-3.5 text-success" />
            Permiso fijo, no editable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true">—</span>
            No aplica al rol
          </span>
        </div>
      }
    >
      <RolesTabla
        roles={matriz.roles}
        permisos={matriz.permisos}
        seleccion={seleccion}
        original={original}
        onAlternar={onAlternar}
        busqueda={busqueda}
        grupo={grupo}
      />
    </DataPanel>
  );
}
