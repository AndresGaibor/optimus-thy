import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { LimitesPan } from './useVistaEcografia';
import { formatearDimensiones } from './formato';
import { VisorEstado } from './VisorEstado';

interface VisorLienzoProps {
  /** Ecografía visible. */
  imagen: ImagenCaso;
  /** Ampliación relativa al encuadre inicial. */
  zoom: number;
  /** Desplazamiento en píxeles. */
  pan: LimitesPan;
  /** Brillo de presentación, 50–150. */
  brillo: number;
  /** Contraste de presentación, 50–150. */
  contraste: number;
  /** Actualiza el desplazamiento; los límites se aplican en el hook. */
  onPan: (pan: LimitesPan) => void;
  /** Notifica el tamaño del lienzo para limitar el desplazamiento. */
  onDimensiones: (dimensiones: { ancho: number; alto: number }) => void;
  /** Vuelve a pedir el listado para obtener una URL vigente. */
  onRefrescar: () => Promise<void>;
  /** Hay un refresco del listado en curso. */
  actualizando: boolean;
}

type EstadoCarga = 'cargando' | 'disponible' | 'error';

/** Imagen visible, zoom, pan y detección real de carga y error. */
export function VisorLienzo({
  imagen,
  zoom,
  pan,
  brillo,
  contraste,
  onPan,
  onDimensiones,
  onRefrescar,
  actualizando,
}: VisorLienzoProps) {
  const [estado, setEstado] = useState<EstadoCarga>('cargando');
  const [intento, setIntento] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const imagenRef = useRef<HTMLImageElement | null>(null);
  const arrastre = useRef<{ x: number; y: number; origen: LimitesPan } | null>(null);
  const formato = imagen.formato.toUpperCase();
  const dimensiones = formatearDimensiones(imagen.ancho, imagen.alto);
  const alt =
    dimensiones === 'No disponible'
      ? `Ecografía ${formato}`
      : `Ecografía ${formato} de ${dimensiones}`;

  useEffect(() => {
    setEstado('cargando');
    setArrastrando(false);
    arrastre.current = null;
  }, [imagen.id, imagen.url]);

  const medir = useCallback(() => {
    const imagenVisible = imagenRef.current;
    const nodo = contenedor.current;
    if (!imagenVisible || !nodo) return;
    onDimensiones({
      ancho: imagenVisible.offsetWidth || nodo.clientWidth,
      alto: imagenVisible.offsetHeight || nodo.clientHeight,
    });
  }, [onDimensiones]);

  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo) return;
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [medir]);

  const soltar = (event: PointerEvent<HTMLDivElement>) => {
    arrastre.current = null;
    setArrastrando(false);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const iniciarArrastre = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || estado !== 'disponible') return;
    const objetivo = event.target as HTMLElement;
    if (objetivo.closest('button, a, input, select, textarea')) return;
    arrastre.current = { x: event.clientX, y: event.clientY, origen: pan };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setArrastrando(true);
  };

  const moverArrastre = (event: PointerEvent<HTMLDivElement>) => {
    const actual = arrastre.current;
    if (actual === null) return;
    onPan({
      x: actual.origen.x + event.clientX - actual.x,
      y: actual.origen.y + event.clientY - actual.y,
    });
  };

  const estilo: CSSProperties = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
    filter: `brightness(${brillo}%) contrast(${contraste}%)`,
  };

  const reintentar = () => {
    setEstado('cargando');
    setIntento((valor) => valor + 1);
    void onRefrescar();
  };

  return (
    <div className="visor-canvas-region">
      <div
        ref={contenedor}
        role="region"
        aria-label="Área de visualización de la ecografía"
        tabIndex={0}
        className="visor-canvas"
        data-arrastrando={arrastrando ? 'true' : 'false'}
        onPointerDown={iniciarArrastre}
        onPointerMove={moverArrastre}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onLostPointerCapture={soltar}
      >
        <img
          ref={imagenRef}
          key={`${imagen.id}:${imagen.url}:${intento}`}
          src={imagen.url}
          alt={alt}
          draggable={false}
          className="visor-image"
          style={estilo}
          onLoad={() => {
            setEstado('disponible');
            medir();
          }}
          onError={() => setEstado('error')}
        />
        {estado === 'disponible' ? null : (
          <VisorEstado
            fallo={estado === 'error'}
            actualizando={actualizando}
            onReintentar={reintentar}
          />
        )}
      </div>
    </div>
  );
}
