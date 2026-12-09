import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import { SearchInput } from '../../design-system/components/molecules/SearchInput';
import { Select } from '../../design-system/components/atoms/Select';
import type { Institucion } from '../../api/usuarios';

export type FiltroEstado = '' | 'activo' | 'inactivo';

export interface UsuariosFiltrosProps {
  busqueda: string;
  onBusqueda: (valor: string) => void;
  filtroEstado: FiltroEstado;
  onEstado: (valor: FiltroEstado) => void;
  filtroInstitucion: string;
  onInstitucion: (valor: string) => void;
  instituciones: Institucion[];
  hayFiltrosActivos: boolean;
  onLimpiar: () => void;
}

/** Filtros del listado en una sola barra compacta. */
export function UsuariosFiltros({
  busqueda,
  onBusqueda,
  filtroEstado,
  onEstado,
  filtroInstitucion,
  onInstitucion,
  instituciones,
  hayFiltrosActivos,
  onLimpiar,
}: UsuariosFiltrosProps) {
  return (
    <FilterBar label="Filtros de usuarios" {...(hayFiltrosActivos ? { onReset: onLimpiar } : {})}>
      <SearchInput
        label="Buscar usuario"
        value={busqueda}
        onChange={(evento) => onBusqueda(evento.target.value)}
        placeholder="Nombre o correo electrónico"
        containerClassName="min-w-0 flex-1 sm:max-w-sm"
        onClear={() => onBusqueda('')}
      />
      <Select
        id="filtro-institucion"
        aria-label="Institución"
        value={filtroInstitucion}
        onChange={(evento) => onInstitucion(evento.target.value)}
        containerClassName="w-full sm:w-52"
      >
        <option value="">Todas las instituciones</option>
        {instituciones.map((institucion) => (
          <option key={institucion.id} value={institucion.id}>
            {institucion.nombre}
          </option>
        ))}
      </Select>
      <Select
        id="filtro-estado"
        aria-label="Estado"
        value={filtroEstado}
        onChange={(evento) => onEstado(evento.target.value as FiltroEstado)}
        containerClassName="w-full sm:w-36"
      >
        <option value="">Todos los estados</option>
        <option value="activo">Activos</option>
        <option value="inactivo">Inactivos</option>
      </Select>
    </FilterBar>
  );
}
