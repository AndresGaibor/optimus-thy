import { Download } from 'lucide-react';
import { useRef } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import { Button, Label, Select } from '../../../design-system';
import {
  agruparPorImagen,
  etiquetasHistorial,
  fechaCorta,
  type GrupoImagen,
} from './selectorInferenciaUtils';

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

/**
 * ## Cuándo usarlo
 * Para elegir la ecografía analizada, consultar análisis previos de esa ecografía y descargar
 * informes sin convertirlos en acciones principales.
 * ## Cuándo no usarlo
 * No para elegir nódulos ni para iniciar nuevos análisis.
 * ## Anatomía
 * Tarjetas compactas con miniatura, número de ecografía y fecha del último análisis; historial
 * solo cuando esa ecografía tiene varios análisis; grupo secundario de informes.
 * ## Accesibilidad
 * Cada tarjeta es un botón con `aria-pressed`, las flechas recorren ecografías y el grupo de
 * informes conserva nombres explícitos y estado de descarga.
 * ## Responsive
 * Las tarjetas y el grupo de informes envuelven en una columna sin ocultar opciones.
 */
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
  const grupos = agruparPorImagen(inferencias, imagenes);
  const grupoSeleccionado =
    grupos.find((grupo) => grupo.analisis.some((item) => item.id === seleccionadaId)) ?? null;
  const etiquetas: Map<string, string> = grupoSeleccionado
    ? etiquetasHistorial(grupoSeleccionado.analisis)
    : new Map();
  const botones = useRef<Array<HTMLButtonElement | null>>([]);
  const ocupado = descargando || descargandoConsolidado;

  const elegirGrupo = (grupo: GrupoImagen, indice: number, enfocar = false) => {
    const seleccionActual =
      seleccionadaId && grupo.analisis.some((item) => item.id === seleccionadaId)
        ? seleccionadaId
        : null;
    const destino = seleccionActual ?? grupo.analisis[0]?.id;
    if (!destino) return;
    onSeleccionar(destino);
    if (enfocar) botones.current[indice]?.focus();
  };

  return (
    <div className="resultado-selector-superficie">
      <div className="resultado-selector-ecografias">
        <div role="group" aria-label="Ecografías del caso" className="resultado-ecografias-lista">
          {grupos.map((grupo, indice) => {
            const seleccionada = grupo === grupoSeleccionado;
            const ultimo = grupo.analisis[0];
            const nombre =
              grupo.posicion > 0 ? `Ecografía ${grupo.posicion}` : 'Ecografía no disponible';
            return (
              <Button
                key={grupo.imagen?.id ?? grupo.analisis[0]?.id ?? indice}
                ref={(elemento) => {
                  botones.current[indice] = elemento;
                }}
                type="button"
                variant={seleccionada ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={seleccionada}
                className="resultado-ecografia-tarjeta"
                onClick={() => elegirGrupo(grupo, indice)}
                onKeyDown={(evento) => {
                  if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return;
                  evento.preventDefault();
                  const delta = evento.key === 'ArrowRight' ? 1 : -1;
                  const siguiente = (indice + delta + grupos.length) % grupos.length;
                  const destino = grupos[siguiente];
                  if (destino) elegirGrupo(destino, siguiente, true);
                }}
              >
                {grupo.imagen?.url ? (
                  <img
                    src={grupo.imagen.url}
                    alt=""
                    className="resultado-ecografia-miniatura"
                    loading="lazy"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="resultado-ecografia-miniatura resultado-ecografia-miniatura-vacia"
                  >
                    Ecografía
                  </span>
                )}
                <span className="resultado-ecografia-texto">
                  <span className="resultado-ecografia-nombre">{nombre}</span>
                  {ultimo ? (
                    <span className="resultado-ecografia-fecha">
                      Análisis: {fechaCorta(ultimo)} · {ultimo.modelo.nombre}{' '}
                      {ultimo.modelo.version}
                    </span>
                  ) : null}
                </span>
              </Button>
            );
          })}
        </div>

        {grupoSeleccionado && grupoSeleccionado.analisis.length > 1 ? (
          <div className="resultado-historial">
            <Label htmlFor="historial-analisis">Historial de análisis</Label>
            <Select
              id="historial-analisis"
              value={seleccionadaId ?? ''}
              onChange={(evento) => onSeleccionar(evento.currentTarget.value)}
            >
              {grupoSeleccionado.analisis.map((item) => (
                <option key={item.id} value={item.id}>
                  {etiquetas.get(item.id)}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      <div className="resultado-informes" role="group" aria-label="Informes">
        <Button
          variant="outline"
          size="sm"
          onClick={onDescargar}
          loading={descargando}
          disabled={seleccionadaId === null || !puedeDescargar || ocupado}
          title="Incluye el análisis seleccionado, sin imágenes."
        >
          <Download aria-hidden="true" />
          Informe del análisis
        </Button>
        {onDescargarConsolidado ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onDescargarConsolidado}
            loading={descargandoConsolidado}
            disabled={!puedeDescargar || ocupado || inferencias.length === 0}
            title="Incluye todos los análisis del caso, sin imágenes."
          >
            <Download aria-hidden="true" />
            Informe del caso
          </Button>
        ) : null}
        {revisionPendiente && seleccionadaId !== null ? (
          <p id="estado-informe" className="text-caption text-muted-foreground">
            El informe incluirá el estado de revisión pendiente.
          </p>
        ) : null}
      </div>
    </div>
  );
}
