import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Label, Select } from '../../../design-system';
import { clasificarResultado } from '../resultadosFormato';

interface NavegacionNoduloProps {
  nodulos: NoduloInferencia[];
  indiceSeleccionado: number | null;
  onSeleccionarIndice: (indice: number) => void;
}

/** Selector de nódulo con botones anterior/siguiente para revisar hallazgos en orden. */
export function NavegacionNodulo({
  nodulos,
  indiceSeleccionado,
  onSeleccionarIndice,
}: NavegacionNoduloProps) {
  const indiceActual = indiceSeleccionado ?? nodulos[0]?.indice ?? null;
  const posicion = nodulos.findIndex((item) => item.indice === indiceActual);
  const anterior = posicion > 0 ? nodulos[posicion - 1] : undefined;
  const siguiente =
    posicion >= 0 && posicion < nodulos.length - 1 ? nodulos[posicion + 1] : undefined;

  return (
    <div className="flex items-end gap-2">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0"
        aria-label="Nódulo anterior"
        title="Nódulo anterior"
        disabled={!anterior}
        onClick={() => {
          if (anterior) onSeleccionarIndice(anterior.indice);
        }}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Label htmlFor="selector-nodulo">Nódulo</Label>
        <Select
          id="selector-nodulo"
          value={indiceSeleccionado === null ? '' : String(indiceSeleccionado)}
          onChange={(evento) => onSeleccionarIndice(Number(evento.currentTarget.value))}
        >
          {nodulos.map((item) => (
            <option key={item.indice} value={item.indice}>
              Nódulo {item.indice} ·{' '}
              {clasificarResultado(item.clase).texto.replace(/^IA: /, '').replace(/^IA /i, '')}
            </option>
          ))}
        </Select>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0"
        aria-label="Nódulo siguiente"
        title="Nódulo siguiente"
        disabled={!siguiente}
        onClick={() => {
          if (siguiente) onSeleccionarIndice(siguiente.indice);
        }}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}
