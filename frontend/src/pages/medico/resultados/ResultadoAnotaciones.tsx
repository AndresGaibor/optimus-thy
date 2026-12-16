import type { NoduloInferencia } from '../../../api/resultados';
import { cajaEnImagen } from './resultadoArtefactosTipos';

interface AnotacionesProps {
  ancho: number;
  alto: number;
  nodulos: NoduloInferencia[];
  indiceSeleccionado: number | null | undefined;
  onSeleccionarIndice: ((indice: number) => void) | undefined;
  mostrar: boolean;
  url: string;
  onError: () => void;
  onLoad?: () => void;
  viewBox?: string | undefined;
  opacidad?: number | undefined;
}

/**
 * Ecografía original con las cajas reales del modelo.
 *
 * Las coordenadas vienen del contrato (`caja` en píxeles de la imagen) y nunca
 * se inventan; es una representación del modelo, no una localización validada.
 */
export function Anotaciones({
  ancho,
  alto,
  nodulos,
  indiceSeleccionado,
  onSeleccionarIndice,
  mostrar,
  url,
  onError,
  onLoad,
  viewBox,
  opacidad = 1,
}: AnotacionesProps) {
  const validos = nodulos.filter((item) => cajaEnImagen(item, ancho, alto));
  return (
    <svg
      className="resultado-lienzo-svg"
      viewBox={viewBox ?? `0 0 ${ancho} ${alto}`}
      role="group"
      aria-label={
        mostrar && validos.length > 0
          ? `Ecografía con ${validos.length} ${validos.length === 1 ? 'nódulo anotado' : 'nódulos anotados'} por el modelo`
          : 'Ecografía original'
      }
    >
      <image href={url} x={0} y={0} width={ancho} height={alto} onError={onError} onLoad={onLoad} />
      {mostrar
        ? validos.map((item) => {
            const activo = item.indice === indiceSeleccionado;
            const xEtiqueta = Math.min(Math.max(0, ancho - 72), Math.max(0, item.caja.x ?? 0));
            const yEtiqueta = Math.max(18, item.caja.y ?? 0);
            return (
              <g
                key={item.indice}
                className={activo ? 'resultado-caja resultado-caja-activa' : 'resultado-caja'}
                opacity={opacidad}
                role={onSeleccionarIndice ? 'button' : undefined}
                tabIndex={onSeleccionarIndice ? 0 : undefined}
                pointerEvents={onSeleccionarIndice ? 'all' : undefined}
                aria-label={`Nódulo ${item.indice}`}
                aria-pressed={onSeleccionarIndice ? activo : undefined}
                onClick={() => onSeleccionarIndice?.(item.indice)}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter' || evento.key === ' ') {
                    evento.preventDefault();
                    onSeleccionarIndice?.(item.indice);
                  }
                }}
              >
                <rect
                  x={item.caja.x ?? 0}
                  y={item.caja.y ?? 0}
                  width={item.caja.w ?? 0}
                  height={item.caja.h ?? 0}
                  rx={4}
                  fill="none"
                  strokeWidth={activo ? 2.5 : 1.5}
                  vectorEffect="non-scaling-stroke"
                />
                <g transform={`translate(${xEtiqueta} ${yEtiqueta})`}>
                  <rect x={0} y={-18} width={72} height={18} rx={3} />
                  <text x={36} y={-5} textAnchor="middle" className="resultado-caja-etiqueta">
                    Nódulo {item.indice}
                  </text>
                </g>
              </g>
            );
          })
        : null}
    </svg>
  );
}
