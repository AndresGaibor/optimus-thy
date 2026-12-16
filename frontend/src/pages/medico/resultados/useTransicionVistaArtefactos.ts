import { useEffect, useRef } from 'react';
import type { TipoArtefacto } from './resultadoArtefactosTipos';
import { MOTIVO_TRANSICION } from './resultadoVistas';

interface TransicionVistaArgs {
  inferenciaId: string;
  identidadImagen: string | null;
  noduloIndice: number | null;
  hayCajas: boolean;
  tipo: TipoArtefacto;
  url: string | null;
  vistaInicial: TipoArtefacto;
  disponibles: TipoArtefacto[];
  motivos: Partial<Record<TipoArtefacto, string>>;
  setTipo: (tipo: TipoArtefacto) => void;
  setMensajeVista: (mensaje: string | null) => void;
  setComparando: (comparando: boolean) => void;
  setOpacidad: (opacidad: number) => void;
}

export function useTransicionVistaArtefactos({
  inferenciaId,
  identidadImagen,
  noduloIndice,
  hayCajas,
  tipo,
  url,
  vistaInicial,
  disponibles,
  motivos,
  setTipo,
  setMensajeVista,
  setComparando,
  setOpacidad,
}: TransicionVistaArgs) {
  const contextoAnterior = useRef({ inferenciaId, imagenId: identidadImagen });
  useEffect(() => {
    const cambioDeImagenOInferencia =
      contextoAnterior.current.inferenciaId !== inferenciaId ||
      contextoAnterior.current.imagenId !== identidadImagen;
    contextoAnterior.current = { inferenciaId, imagenId: identidadImagen };
    if (cambioDeImagenOInferencia) {
      setTipo(vistaInicial);
      setMensajeVista(null);
      setComparando(false);
      setOpacidad(1);
      return;
    }
    if (tipo !== 'original' && motivos[tipo] !== undefined) {
      if (disponibles.includes('original')) {
        setTipo('original');
        setMensajeVista(MOTIVO_TRANSICION);
      } else {
        setMensajeVista(null);
      }
    }
    // `disponible` se deriva de motivos, url y hayCajas; las identidades cubren el contexto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inferenciaId, identidadImagen, noduloIndice, hayCajas, tipo, url, vistaInicial]);
}
