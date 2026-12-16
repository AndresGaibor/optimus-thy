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
  descargandoConsolidado?: boolean;
  puedeDescargar?: boolean;
  revisionPendiente?: boolean;
  onSeleccionar: (id: string) => void;
  onDescargar: () => void;
  onDescargarConsolidado?: () => void;
}

/** Selector de una inferencia por fecha, modelo y ecografía; descarga informes exactos. */
export function SelectorInferencia({
  inferencias,
  imagenes,
  seleccionadaId,
  descargando,
  descargandoConsolidado = false,
  puedeDescargar = true,
  revisionPendiente = false,
  onSeleccionar,
  onDescargar,
  onDescargarConsolidado,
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
  const ocupado = descargando || descargandoConsolidado;

  return (
    <div className="flex flex-col gap-3">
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
        <div className="flex flex-col gap-2 sm:items-end">
          <Button
            variant="default"
            onClick={onDescargar}
            loading={descargando}
            disabled={seleccionadaId === null || !puedeDescargar || ocupado}
            aria-describedby="ayuda-informe-individual"
            className="w-full sm:w-auto"
          >
            <Download aria-hidden="true" />
            Descargar informe de este análisis (PDF)
          </Button>
          {seleccionadaId !== null ? (
            <p id="ayuda-informe-individual" className="text-small text-muted-foreground">
              {revisionPendiente
                ? 'El informe incluirá el estado de revisión pendiente'
                : 'Incluye el análisis seleccionado, sin imágenes.'}
            </p>
          ) : null}
        </div>
      </div>

      {onDescargarConsolidado ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <Button
            variant="outline"
            onClick={onDescargarConsolidado}
            loading={descargandoConsolidado}
            disabled={!puedeDescargar || ocupado || inferencias.length === 0}
            aria-describedby="ayuda-informe-consolidado"
            className="w-full sm:w-auto"
          >
            <Download aria-hidden="true" />
            Descargar informe del caso (PDF)
          </Button>
          <p
            id="ayuda-informe-consolidado"
            className="text-small text-muted-foreground sm:max-w-md sm:text-right"
          >
            {inferencias.length > 1
              ? 'Incluye todos los análisis del caso, sin imágenes'
              : 'Incluye el análisis del caso, sin imágenes'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
