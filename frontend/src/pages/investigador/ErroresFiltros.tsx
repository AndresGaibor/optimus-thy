import type { ModeloMetricas } from '../../api/metricas';
import { Input } from '../../design-system/components/atoms/Input';
import { Select } from '../../design-system/components/atoms/Select';
import { Field } from '../../design-system/components/molecules/Field';
import { FilterBar } from '../../design-system/components/molecules/FilterBar';
import type { FiltrosErrores as Filtros, TipoError } from '../../api/errores';
import { versionMostrada } from '../../lib/modelo';

interface FiltrosErroresProps {
  filtros: Filtros;
  modelos: ModeloMetricas[];
  rangoInvalido: boolean;
  onCambio: (filtros: Filtros) => void;
}

/** Filtros de fecha, tipo y modelo para el análisis de errores. */
export function FiltrosErrores({ filtros, modelos, rangoInvalido, onCambio }: FiltrosErroresProps) {
  const hayFiltros =
    filtros.tipo !== 'todos' || Boolean(filtros.desde || filtros.hasta || filtros.modelo);
  const cambiar = (parcial: Partial<Filtros>) => onCambio({ ...filtros, ...parcial });
  const vacios: Filtros = { tipo: 'todos', desde: '', hasta: '', modelo: '' };

  return (
    <FilterBar
      label="Filtros de errores"
      {...(hayFiltros ? { onReset: () => onCambio(vacios) } : {})}
    >
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Desde">
          <Input
            id="errores-desde"
            type="date"
            value={filtros.desde ?? ''}
            aria-invalid={rangoInvalido}
            onChange={(evento) => cambiar({ desde: evento.target.value })}
          />
        </Field>
        <Field label="Hasta">
          <Input
            id="errores-hasta"
            type="date"
            value={filtros.hasta ?? ''}
            aria-invalid={rangoInvalido}
            onChange={(evento) => cambiar({ hasta: evento.target.value })}
          />
        </Field>
        <Field label="Tipo de error">
          <Select
            id="errores-tipo"
            value={filtros.tipo}
            onChange={(evento) => cambiar({ tipo: evento.target.value as TipoError })}
          >
            <option value="todos">Todos</option>
            <option value="falso_positivo">Falsos positivos</option>
            <option value="falso_negativo">Falsos negativos</option>
          </Select>
        </Field>
        <Field label="Modelo">
          <Select
            id="errores-modelo"
            value={filtros.modelo ?? ''}
            onChange={(evento) => cambiar({ modelo: evento.target.value })}
          >
            <option value="">Todos los modelos</option>
            {modelos.map((modelo) => (
              <option key={modelo.id} value={modelo.id}>
                {modelo.nombre} {versionMostrada(modelo.version)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </FilterBar>
  );
}
