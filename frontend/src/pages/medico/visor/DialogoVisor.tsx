import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Dialog } from '../../../design-system';
import { formatearDimensiones } from './formato';
import { ControlesVista } from './ControlesVista';
import { MetadatosImagen } from './MetadatosImagen';
import { VisorEncabezado } from './VisorEncabezado';
import { VisorHerramientas } from './VisorHerramientas';
import { VisorLienzo } from './VisorLienzo';
import { VisorMiniaturas } from './VisorMiniaturas';
import { useVistaEcografia } from './useVistaEcografia';

export interface DialogoVisorProps {
  /** Ecografías del caso, en el orden de navegación. */
  imagenes: ImagenCaso[];
  /** Imagen seleccionada por id; `null` si no hay selección. */
  imagenId: string | null;
  /** Controla la apertura del diálogo. */
  abierto: boolean;
  /** Notifica el cierre o la apertura. */
  onOpenChange: (abierto: boolean) => void;
  /** Notifica la nueva imagen seleccionada por id. */
  onImagenChange: (imagenId: string) => void;
  /** Se abrió desde la página del caso. */
  desdeCaso?: boolean;
  /** Códigos disponibles para el encabezado. */
  contexto?: { codigoCaso?: string; codigoPaciente?: string };
  /** Refresca el listado para obtener una URL firmada vigente. */
  onRefrescarImagenes?: () => Promise<void>;
}

/**
 * Estación de visualización de ecografías: pantalla completa, miniaturas, lienzo,
 * inspector de ajustes y metadatos, navegación y estado.
 */
export function DialogoVisor({
  imagenes,
  imagenId,
  abierto,
  onOpenChange,
  onImagenChange,
  desdeCaso = false,
  contexto,
  onRefrescarImagenes,
}: DialogoVisorProps) {
  const posicion = imagenes.findIndex((item) => item.id === imagenId);
  const imagen = posicion >= 0 ? imagenes[posicion] : undefined;
  const vista = useVistaEcografia(imagen?.id ?? '');
  const [dimensiones, setDimensiones] = useState({ ancho: 0, alto: 0 });
  const [actualizando, setActualizando] = useState(false);
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false);

  const refrescar = useCallback(async () => {
    if (!onRefrescarImagenes) return;
    setActualizando(true);
    try {
      await onRefrescarImagenes();
    } catch {
      // El error de carga sigue visible; no se añaden parámetros ni reintentos automáticos.
    } finally {
      setActualizando(false);
    }
  }, [onRefrescarImagenes]);

  const { reajustarPan } = vista;
  const limiteX = (dimensiones.ancho * (vista.zoom - 1)) / 2;
  const limiteY = (dimensiones.alto * (vista.zoom - 1)) / 2;
  const limites = { x: limiteX, y: limiteY };

  useEffect(() => {
    reajustarPan({ x: limiteX, y: limiteY });
  }, [limiteX, limiteY, reajustarPan]);

  if (!imagen) return null;

  const total = imagenes.length;
  const formato = imagen.formato.toUpperCase();
  const dimensionesTexto = formatearDimensiones(imagen.ancho, imagen.alto);

  const navegar = (delta: number) => {
    const siguiente = imagenes[posicion + delta];
    if (siguiente) onImagenChange(siguiente.id);
  };

  const alTeclear = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const objetivo = event.target as HTMLElement;
    if (objetivo.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    navegar(event.key === 'ArrowLeft' ? -1 : 1);
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={onOpenChange}
      title={desdeCaso ? 'Gestionar ecografías' : 'Visor de ecografías'}
      description="Ecografía del caso en modo de solo lectura. Los ajustes no modifican la imagen almacenada."
      hideHeader
      className="visor-shell visor-clinical"
      bodyClassName="visor-body"
    >
      <div className="visor-root">
        <VisorEncabezado
          imagen={imagen}
          desdeCaso={desdeCaso}
          {...(contexto ? { contexto } : {})}
        />
        <VisorHerramientas
          zoom={vista.zoom}
          ajustadoAVentana={vista.ajustadoAVentana}
          restablecido={vista.restablecido}
          posicion={posicion + 1}
          total={total}
          ajustesAbiertos={ajustesAbiertos}
          onAcercar={() => vista.acercar(limites)}
          onAlejar={() => vista.alejar(limites)}
          onAjustarAVentana={vista.ajustarAVentana}
          onRestablecer={vista.restablecer}
          onAnterior={() => navegar(-1)}
          onSiguiente={() => navegar(1)}
          onAjustes={() => setAjustesAbiertos((valor) => !valor)}
        />
        <div className="visor-workbench" onKeyDown={alTeclear}>
          <VisorMiniaturas
            imagenes={imagenes}
            seleccionadaId={imagen.id}
            onSeleccionar={onImagenChange}
          />
          <VisorLienzo
            imagen={imagen}
            zoom={vista.zoom}
            pan={vista.pan}
            brillo={vista.brillo}
            contraste={vista.contraste}
            onPan={(pan) => vista.moverPan(pan, limites)}
            onDimensiones={setDimensiones}
            onRefrescar={refrescar}
            actualizando={actualizando}
          />
          <aside className="visor-inspector" data-abierto={ajustesAbiertos ? 'true' : 'false'}>
            <ControlesVista
              brillo={vista.brillo}
              contraste={vista.contraste}
              onBrilloChange={vista.cambiarBrillo}
              onContrasteChange={vista.cambiarContraste}
            />
            <MetadatosImagen imagen={imagen} />
          </aside>
        </div>
        <div className="visor-status">
          <span aria-live="polite">
            Ecografía {posicion + 1} de {total}
          </span>
          <span>
            {formato} · {dimensionesTexto}
          </span>
          <span>
            {vista.ajustadoAVentana
              ? 'Ajustada a ventana'
              : `Ampliación ${Math.round(vista.zoom * 100)} %`}{' '}
            · Solo lectura
          </span>
        </div>
      </div>
    </Dialog>
  );
}
