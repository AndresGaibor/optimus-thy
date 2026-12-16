import { Download } from 'lucide-react';
import { Button, Label, Select } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import { partesFechaHora } from '../resultadosFormato';
import { etiquetasHistorial } from '../inferencia/historialEtiquetas';

interface SelectorInferenciaProps {
  inferencias: Inferencia[];
  imagenes: ImagenCaso[];
  seleccionadaId: string | null;
  descargando: boolean;
  onSeleccionar: (id: string) => void;
  onDescargar: () => void;
}

/** Selector de una inferencia por fecha, modelo y ecografía; descarga el PDF exacto. */
export function SelectorInferencia({
  inferencias,
  imagenes,
  seleccionadaId,
  descargando,
  onSeleccionar,
  onDescargar,
}: SelectorInferenciaProps) {
  const historia = etiquetasHistorial(inferencias);
  const etiquetasBase = inferencias.map((inferencia) => {
    let etiqueta =
      historia.etiquetas.get(inferencia.id) ??
      `${partesFechaHora(inferencia.creado_en).completa} · ${inferencia.modelo.nombre} ${inferencia.modelo.version}`;
    const separador = etiqueta.lastIndexOf(' · ');
    const sufijo = etiqueta.slice(separador + 3);
    if (separador >= 0 && sufijo !== '' && inferencia.id.startsWith(sufijo)) {
      etiqueta = etiqueta.slice(0, separador);
    }
    const numeroImagen = imagenes.findIndex((imagen) => imagen.id === inferencia.imagen_id) + 1;
    return `${etiqueta} · ${numeroImagen > 0 ? `Ecografía ${numeroImagen}` : 'Ecografía no disponible'}`;
  });
  const frecuencias = new Map<string, number>();
  for (const etiqueta of etiquetasBase) {
    frecuencias.set(etiqueta, (frecuencias.get(etiqueta) ?? 0) + 1);
  }
  const ocurrencias = new Map<string, number>();
  const etiquetas = inferencias.map((_, indice) => {
    const etiqueta = etiquetasBase[indice]!;
    if ((frecuencias.get(etiqueta) ?? 0) < 2) return etiqueta;
    const ocurrencia = (ocurrencias.get(etiqueta) ?? 0) + 1;
    ocurrencias.set(etiqueta, ocurrencia);
    return `${etiqueta} · Análisis ${ocurrencia}`;
  });
  const etiquetaSeleccionada =
    etiquetas[inferencias.findIndex((inferencia) => inferencia.id === seleccionadaId)] ?? '';

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      {inferencias.length > 1 || seleccionadaId === null ? (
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
            {inferencias.map((inferencia, indice) => (
              <option key={inferencia.id} value={inferencia.id}>
                {etiquetas[indice]}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{etiquetaSeleccionada}</p>
      )}
      <Button
        variant="outline"
        onClick={onDescargar}
        loading={descargando}
        disabled={seleccionadaId === null}
        aria-label={`Descargar informe PDF${etiquetaSeleccionada ? ` · ${etiquetaSeleccionada}` : ''}`}
        className="w-full sm:w-auto"
      >
        <Download aria-hidden="true" />
        Descargar informe PDF
      </Button>
    </div>
  );
}
