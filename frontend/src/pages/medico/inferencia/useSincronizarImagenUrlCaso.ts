import { useEffect } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';

interface SincronizarImagenUrlArgs {
  imagenUrl: string | null;
  cargandoImagenes: boolean;
  errorImagenes: unknown;
  imagenes: ImagenCaso[];
  seleccionadaId: string | null;
  seleccionarImagen: (id: string | null) => void;
}

export function useSincronizarImagenUrlCaso({
  imagenUrl,
  cargandoImagenes,
  errorImagenes,
  imagenes,
  seleccionadaId,
  seleccionarImagen,
}: SincronizarImagenUrlArgs) {
  useEffect(() => {
    if (imagenUrl === null || cargandoImagenes || errorImagenes !== null) return;
    if (imagenes.some((imagen) => imagen.id === imagenUrl)) {
      if (seleccionadaId !== imagenUrl) seleccionarImagen(imagenUrl);
    } else if (seleccionadaId !== null) {
      seleccionarImagen(null);
    }
  }, [imagenUrl, imagenes, cargandoImagenes, errorImagenes, seleccionadaId, seleccionarImagen]);
}
