import type { ImagenCaso } from '../../../api/imagenes';

interface NavegacionImagenCasoArgs {
  casoId: string;
  imagenes: ImagenCaso[];
  seleccionada: ImagenCaso | null;
  seleccionadaId: string | null;
  seleccionarImagen: (id: string | null) => void;
  onCambiarImagenUrl?: ((id: string | null) => void) | undefined;
  mostrarResultado: boolean;
  resultadoId: string | null;
  bloqueado: boolean;
}

export function useNavegacionImagenCaso({
  casoId,
  imagenes,
  seleccionada,
  seleccionadaId,
  seleccionarImagen,
  onCambiarImagenUrl,
  mostrarResultado,
  resultadoId,
  bloqueado,
}: NavegacionImagenCasoArgs) {
  const cambiarImagen = (id: string | null) => {
    seleccionarImagen(id);
    onCambiarImagenUrl?.(id);
  };
  const posicionSeleccionada = seleccionada
    ? imagenes.findIndex((imagen) => imagen.id === seleccionada.id) + 1
    : 0;
  const destinoCaso =
    mostrarResultado && resultadoId
      ? `/medico/casos/${encodeURIComponent(casoId)}?tab=resultados&inferencia=${encodeURIComponent(resultadoId)}`
      : `/medico/casos/${encodeURIComponent(casoId)}?tab=ecografias${
          seleccionadaId ? `&imagen=${encodeURIComponent(seleccionadaId)}` : ''
        }`;
  const cambiarImagenDireccion = (direccion: -1 | 1) => {
    if (bloqueado || imagenes.length < 2) return;
    const indice = seleccionada
      ? imagenes.findIndex((imagen) => imagen.id === seleccionada.id)
      : -1;
    if (indice < 0) return;
    const siguiente = imagenes[(indice + direccion + imagenes.length) % imagenes.length];
    if (siguiente) cambiarImagen(siguiente.id);
  };
  return { cambiarImagen, posicionSeleccionada, destinoCaso, cambiarImagenDireccion };
}
