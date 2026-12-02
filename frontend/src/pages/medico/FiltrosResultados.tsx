import { RotateCcw } from 'lucide-react';
import { Button, Input, Label, Select } from '../../design-system';
import { SelectorPacienteFiltro } from './resultados/SelectorPacienteFiltro';

interface FiltrosResultadosProps {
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

/** Filtros combinables de la consulta institucional de resultados (HU-081). */
export function FiltrosResultados({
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
}: FiltrosResultadosProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SelectorPacienteFiltro
          pacienteId={pacienteId}
          pacienteCodigo={pacienteCodigo}
          onSeleccionar={onPaciente}
          onQuitar={onQuitarPaciente}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-desde">Desde</Label>
          <Input
            id="filtro-desde"
            type="date"
            value={desde}
            aria-invalid={errorRango ? true : undefined}
            onChange={(evento) => onDesde(evento.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-hasta">Hasta</Label>
          <Input
            id="filtro-hasta"
            type="date"
            value={hasta}
            aria-invalid={errorRango ? true : undefined}
            onChange={(evento) => onHasta(evento.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-clase">Resultado</Label>
          <Select
            id="filtro-clase"
            value={clase}
            onChange={(evento) => onClase(evento.target.value)}
          >
            <option value="">Todas</option>
            <option value="benigno">Benigno</option>
            <option value="maligno">Maligno</option>
            <option value="sin_nodulo">Normal (sin nódulo)</option>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {errorRango ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {errorRango}
          </p>
        ) : (
          <span />
        )}
        <Button variant="ghost" size="sm" onClick={onLimpiar}>
          <RotateCcw aria-hidden="true" />
          Limpiar filtros
        </Button>
      </div>
    </div>
  );
}
