import { RotateCcw } from 'lucide-react';
import { Button, Input, Label, Select } from '../../design-system';
import { SelectorPacienteFiltro } from './resultados/SelectorPacienteFiltro';

export interface FiltrosResultadosProps {
  pacienteId: string;
  pacienteCodigo: string;
  desde: string;
  hasta: string;
  clase: string;
  revision: 'pendiente' | 'revisada' | '';
  periodo: string;
  puedeLimpiar: boolean;
  errorRango: string | null;
  onPaciente: (pacienteId: string, pacienteCodigo: string) => void;
  onQuitarPaciente: () => void;
  onDesde: (valor: string) => void;
  onHasta: (valor: string) => void;
  onClase: (valor: string) => void;
  onRevision: (valor: 'pendiente' | 'revisada' | '') => void;
  onPeriodo: (valor: string) => void;
  onLimpiar: () => void;
}

/**
 * ## Cuándo usarlo
 * Para combinar filtros del listado institucional de resultados.
 * ## Cuándo no usarlo
 * No usarlo para consultar inferencias dentro de un caso.
 * ## Anatomía
 * Selector de paciente, período, clasificación, revisión y limpieza contextual.
 * ## Accesibilidad
 * Cada selector tiene etiqueta visible; el rango inválido se anuncia junto a «Hasta».
 * ## Responsive
 * Los filtros se envuelven en varias líneas cuando el ancho no permite una sola fila.
 */
export function FiltrosResultados({
  pacienteId,
  pacienteCodigo,
  desde,
  hasta,
  clase,
  revision,
  periodo,
  puedeLimpiar,
  errorRango,
  onPaciente,
  onQuitarPaciente,
  onDesde,
  onHasta,
  onClase,
  onRevision,
  onPeriodo,
  onLimpiar,
}: FiltrosResultadosProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <SelectorPacienteFiltro
          pacienteId={pacienteId}
          pacienteCodigo={pacienteCodigo}
          onSeleccionar={onPaciente}
          onQuitar={onQuitarPaciente}
        />
        <div className="flex min-w-44 flex-col gap-1">
          <Label htmlFor="filtro-periodo">Período</Label>
          <Select
            id="filtro-periodo"
            value={periodo}
            onChange={(evento) => onPeriodo(evento.target.value)}
          >
            <option value="todas">Todas las fechas</option>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="personalizado">Personalizado</option>
          </Select>
        </div>
        {periodo === 'personalizado' ? (
          <>
            <div className="flex min-w-36 flex-col gap-1">
              <Label htmlFor="filtro-desde">Desde</Label>
              <Input
                id="filtro-desde"
                type="date"
                value={desde}
                aria-invalid={errorRango ? true : undefined}
                onChange={(evento) => onDesde(evento.target.value)}
              />
            </div>
            <div className="flex min-w-36 flex-col gap-1">
              <Label htmlFor="filtro-hasta">Hasta</Label>
              <Input
                id="filtro-hasta"
                type="date"
                value={hasta}
                aria-invalid={errorRango ? true : undefined}
                aria-describedby={errorRango ? 'error-rango-resultados' : undefined}
                onChange={(evento) => onHasta(evento.target.value)}
              />
              {errorRango ? (
                <span
                  id="error-rango-resultados"
                  role="alert"
                  className="text-sm font-medium text-danger"
                >
                  {errorRango}
                </span>
              ) : null}
            </div>
          </>
        ) : null}
        <div className="flex flex-col gap-1">
          <Label htmlFor="filtro-clase">Clasificación de IA</Label>
          <Select
            id="filtro-clase"
            value={clase}
            onChange={(evento) => onClase(evento.target.value)}
          >
            <option value="">Todas</option>
            <option value="benigno">Benigno</option>
            <option value="maligno">Maligno</option>
            <option value="sin_nodulo">Sin nódulos detectados</option>
          </Select>
        </div>
        <div className="flex min-w-40 flex-col gap-1">
          <Label htmlFor="filtro-revision">Revisión médica</Label>
          <Select
            id="filtro-revision"
            value={revision}
            onChange={(evento) => onRevision(evento.target.value as 'pendiente' | 'revisada' | '')}
          >
            <option value="">Todas</option>
            <option value="pendiente">Pendiente</option>
            <option value="revisada">Revisada</option>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {puedeLimpiar ? (
          <Button variant="ghost" size="sm" onClick={onLimpiar}>
            <RotateCcw aria-hidden="true" />
            Limpiar filtros
          </Button>
        ) : null}
      </div>
    </div>
  );
}
