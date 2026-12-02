import { Download } from 'lucide-react';
import { Button, Label, Select } from '../../../design-system';
import type { Inferencia } from '../../../api/resultados';
import { idCorto, partesFechaHora } from '../resultadosFormato';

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
      <div className="flex w-full flex-col gap-1 resultado-selector">
        <Label htmlFor="selector-inferencia">Inferencia</Label>
        <Select
          id="selector-inferencia"
          value={seleccionadaId ?? ''}
          onChange={(evento) => onSeleccionar(evento.currentTarget.value)}
        >
          <option value="" disabled>
            Selecciona una inferencia
          </option>
          {inferencias.map((inferencia) => {
            const fecha = partesFechaHora(inferencia.creado_en);
            const etiqueta = `${fecha.completa} · ${inferencia.modelo.nombre} ${inferencia.modelo.version} · ${idCorto(inferencia.id)}`;
            return (
              <option key={inferencia.id} value={inferencia.id}>
                {etiqueta}
              </option>
            );
          })}
        </Select>
      </div>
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
