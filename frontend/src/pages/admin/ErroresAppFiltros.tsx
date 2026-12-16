import { FILTROS_ERRORES_VACIOS, type FiltrosErroresApp } from '../../api/observabilidad';
import { Label } from '../../design-system/components/atoms/Label';
import { Select } from '../../design-system/components/atoms/Select';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';

export interface ErroresAppFiltrosProps {
  filtros: FiltrosErroresApp;
  onCambio: (filtros: FiltrosErroresApp) => void;
}

/** Filtros básicos por origen y estado del listado de errores. */
export function ErroresAppFiltros({ filtros, onCambio }: ErroresAppFiltrosProps) {
  const hayFiltros = filtros.origen !== '' || filtros.estado !== '';
  return (
    <FilterBar
      label="Filtros de errores"
      {...(hayFiltros ? { onReset: () => onCambio(FILTROS_ERRORES_VACIOS) } : {})}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor="errores-origen">Origen</Label>
        <Select
          id="errores-origen"
          value={filtros.origen}
          onChange={(evento) =>
            onCambio({ ...filtros, origen: evento.target.value as FiltrosErroresApp['origen'] })
          }
        >
          <option value="">Todos los orígenes</option>
          <option value="frontend">Frontend</option>
          <option value="backend">Backend</option>
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor="errores-estado">Estado</Label>
        <Select
          id="errores-estado"
          value={filtros.estado}
          onChange={(evento) =>
            onCambio({ ...filtros, estado: evento.target.value as FiltrosErroresApp['estado'] })
          }
        >
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="resuelto">Resueltos</option>
        </Select>
      </div>
    </FilterBar>
  );
}
