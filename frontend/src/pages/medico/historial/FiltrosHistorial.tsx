import { FilterBar, Input, Label, Select } from '../../../design-system';
import { SelectorPacienteFiltro } from '../resultados/SelectorPacienteFiltro';

export interface FiltrosHistorialProps {
  pacienteId: string;
  pacienteCodigo: string;
  desde: string;
  hasta: string;
  clase: string;
  errorRango: string | null;
  onPaciente: (pacienteId: string, pacienteCodigo: string) => void;
  onQuitarPaciente: () => void;
  onDesde: (valor: string) => void;
  onHasta: (valor: string) => void;
  onClase: (valor: string) => void;
  onLimpiar: () => void;
}

/**
 * Filtros del historial institucional de inferencias.
 *
 * ## Cuándo usarlo
 * En el historial institucional para acotar por paciente, rango de fechas o clase.
 * ## Cuándo no usarlo
 * En la variante por caso, que no admite filtros; tampoco para filtros de modelo.
 * ## Anatomía
 * Barra de filtros con selector paginado de paciente, dos fechas, clase y restablecimiento.
 * ## Accesibilidad
 * Cada control conserva su etiqueta; un rango inválido marca ambas fechas con `aria-invalid` y
 * describe el error en un párrafo con `role="alert"` enlazado mediante `aria-describedby`.
 * ## Responsive
 * Los filtros se apilan a 360 px, forman dos columnas desde `sm` y cuatro desde `xl`.
 */
export function FiltrosHistorial({
  pacienteId,
  pacienteCodigo,
  desde,
  hasta,
  clase,
  errorRango,
  onPaciente,
  onQuitarPaciente,
  onDesde,
  onHasta,
  onClase,
  onLimpiar,
}: FiltrosHistorialProps) {
  const errorId = 'historial-error-rango';

  return (
    <FilterBar label="Filtros del historial de inferencias" onReset={onLimpiar}>
      <div className="flex w-full flex-col gap-3">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SelectorPacienteFiltro
            pacienteId={pacienteId}
            pacienteCodigo={pacienteCodigo}
            onSeleccionar={onPaciente}
            onQuitar={onQuitarPaciente}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="historial-desde">Desde</Label>
            <Input
              id="historial-desde"
              type="date"
              value={desde}
              aria-invalid={errorRango ? true : undefined}
              aria-describedby={errorRango ? errorId : undefined}
              onChange={(evento) => onDesde(evento.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="historial-hasta">Hasta</Label>
            <Input
              id="historial-hasta"
              type="date"
              value={hasta}
              aria-invalid={errorRango ? true : undefined}
              aria-describedby={errorRango ? errorId : undefined}
              onChange={(evento) => onHasta(evento.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="historial-clase">Clase</Label>
            <Select
              id="historial-clase"
              value={clase}
              onChange={(evento) => onClase(evento.target.value)}
            >
              <option value="">Todas</option>
              <option value="benigno">Benigno</option>
              <option value="maligno">Maligno</option>
              <option value="sin_nodulo">Sin nódulos detectados</option>
            </Select>
          </div>
        </div>
        {errorRango ? (
          <p id={errorId} role="alert" className="text-sm font-medium text-danger">
            {errorRango}
          </p>
        ) : null}
      </div>
    </FilterBar>
  );
}
