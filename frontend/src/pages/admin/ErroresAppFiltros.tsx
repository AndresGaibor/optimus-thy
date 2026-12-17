import {
  FILTROS_ERRORES_VACIOS,
  hayFiltrosActivos,
  type FiltrosErroresApp,
} from '../../api/observabilidad';
import { Input } from '../../design-system/components/atoms/Input';
import { Label } from '../../design-system/components/atoms/Label';
import { Select } from '../../design-system/components/atoms/Select';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';

export interface ErroresAppFiltrosProps {
  filtros: FiltrosErroresApp;
  onCambio: (filtros: FiltrosErroresApp) => void;
}

/** Filtros por origen, estado, severidad, componente y texto libre. */
export function ErroresAppFiltros({ filtros, onCambio }: ErroresAppFiltrosProps) {
  const hayFiltros = hayFiltrosActivos(filtros);
  return (
    <FilterBar
      label="Filtros de errores"
      {...(hayFiltros ? { onReset: () => onCambio(FILTROS_ERRORES_VACIOS) } : {})}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor="errores-busqueda">Buscar</Label>
        <Input
          id="errores-busqueda"
          type="search"
          placeholder="Mensaje, tipo, ruta o código"
          value={filtros.q}
          onChange={(evento) => onCambio({ ...filtros, q: evento.target.value })}
        />
      </div>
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
        <Label htmlFor="errores-severidad">Severidad</Label>
        <Select
          id="errores-severidad"
          value={filtros.severidad}
          onChange={(evento) =>
            onCambio({
              ...filtros,
              severidad: evento.target.value as FiltrosErroresApp['severidad'],
            })
          }
        >
          <option value="">Todas</option>
          <option value="error">Errores</option>
          <option value="warning">Avisos</option>
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor="errores-componente">Componente</Label>
        <Select
          id="errores-componente"
          value={filtros.componente}
          onChange={(evento) =>
            onCambio({
              ...filtros,
              componente: evento.target.value as FiltrosErroresApp['componente'],
            })
          }
        >
          <option value="">Todos los componentes</option>
          <option value="api">API</option>
          <option value="http">HTTP</option>
          <option value="worker">Worker</option>
          <option value="ui">Interfaz</option>
          <option value="recursos">Recursos</option>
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
