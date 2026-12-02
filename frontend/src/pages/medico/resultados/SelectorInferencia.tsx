import { Download } from 'lucide-react';
import { Button, Label, Select } from '../../../design-system';
import type { Inferencia } from '../../../api/resultados';
import { clasificarResultado, partesFechaHora } from '../resultadosFormato';

interface SelectorInferenciaProps {
  inferencias: Inferencia[];
  seleccionadaId: string | null;
  descargando: boolean;
  onSeleccionar: (id: string) => void;
  onDescargar: () => void;
}

/** Selector de una inferencia y descarga de su reporte, sin ambigüedad por fecha. */
export function SelectorInferencia({
  inferencias,
  seleccionadaId,
  descargando,
  onSeleccionar,
  onDescargar,
}: SelectorInferenciaProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      {inferencias.length > 1 ? (
        <div className="flex w-full flex-col gap-1 resultado-selector">
          <Label htmlFor="selector-inferencia">Análisis</Label>
          <Select
            id="selector-inferencia"
            value={seleccionadaId ?? ''}
            onChange={(evento) => onSeleccionar(evento.currentTarget.value)}
          >
            <option value="" disabled>
              Elige un análisis
            </option>
            {inferencias.map((inferencia) => {
              const fecha = partesFechaHora(inferencia.creado_en);
              const etiqueta = `${fecha.completa} · ${clasificarResultado(inferencia.resultado).texto} · ecografía ${inferencia.imagen_id.slice(0, 8)}`;
              return (
                <option key={inferencia.id} value={inferencia.id}>
                  {etiqueta}
                </option>
              );
            })}
          </Select>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Análisis del {partesFechaHora(inferencias[0]?.creado_en ?? '').completa}
        </p>
      )}
      <Button
        variant="outline"
        onClick={onDescargar}
        loading={descargando}
        disabled={seleccionadaId === null}
        className="w-full sm:w-auto"
      >
        <Download aria-hidden="true" />
        Descargar reporte
      </Button>
    </div>
  );
}
