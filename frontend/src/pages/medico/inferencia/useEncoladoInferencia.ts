import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import {
  encolarInferencia,
  EncoladoInseguroError,
  nuevaClaveIdempotencia,
} from '../../../api/trabajos';
import type { Seguimiento } from '../seguimientoTipos';
import { reconciliarEncolado } from './reconciliarEncolado';

interface ParametrosEncolado {
  casoId: string;
  puedeEncolar: boolean;
  avisar: (mensaje: string | null) => void;
  setErrorOperacion: (mensaje: string | null) => void;
  seguimiento: Pick<Seguimiento, 'analizando' | 'detener' | 'iniciar'>;
  casoDisponible: boolean;
  errorCaso: string | null;
  cargandoImagenes: boolean;
  imagenesDesactualizadas: boolean;
}

/** Encola un análisis con clave idempotente y reconcilia una respuesta incierta sin duplicar. */
export function useEncoladoInferencia({
  casoId,
  puedeEncolar,
  avisar,
  setErrorOperacion,
  seguimiento,
  casoDisponible,
  errorCaso,
  cargandoImagenes,
  imagenesDesactualizadas,
}: ParametrosEncolado) {
  const [preparando, setPreparando] = useState(false);
  const [encoladoIncierto, setEncoladoIncierto] = useState(false);
  const [imagenIncierta, setImagenIncierta] = useState<ImagenCaso | null>(null);
  const encolando = useRef(false);
  const generacion = useRef(0);
  const claveIncierta = useRef<string | null>(null);

  const analizar = useCallback(
    async (imagen: ImagenCaso) => {
      if (!puedeEncolar || encolando.current || seguimiento.analizando !== null) return;
      const solicitud = generacion.current;
      encolando.current = true;
      setPreparando(true);
      setErrorOperacion(null);
      seguimiento.detener();
      const clave = nuevaClaveIdempotencia();
      claveIncierta.current = clave;
      try {
        const trabajo = await encolarInferencia(imagen.id, clave);
        if (solicitud !== generacion.current) return;
        claveIncierta.current = null;
        setEncoladoIncierto(false);
        seguimiento.iniciar(trabajo, imagen.id);
      } catch (fallo) {
        if (solicitud !== generacion.current) return;
        avisar(null);
        if (fallo instanceof EncoladoInseguroError) {
          setEncoladoIncierto(true);
          setImagenIncierta(imagen);
          setErrorOperacion(
            'No se pudo confirmar si el servidor recibió la solicitud de inferencia. No se reintentó automáticamente; revisa los resultados del caso antes de volver a intentarlo.',
          );
        } else {
          claveIncierta.current = null;
          setEncoladoIncierto(false);
          setImagenIncierta(null);
          setErrorOperacion('No se pudo iniciar el análisis. Revisa el caso e inténtalo de nuevo.');
        }
      } finally {
        encolando.current = false;
        setPreparando(false);
      }
    },
    [avisar, puedeEncolar, seguimiento, setErrorOperacion],
  );

  useEffect(() => {
    generacion.current += 1;
    avisar(null);
    setErrorOperacion(null);
    setPreparando(false);
    setEncoladoIncierto(false);
    setImagenIncierta(null);
    claveIncierta.current = null;
    return () => {
      generacion.current += 1;
    };
  }, [avisar, casoId, setErrorOperacion]);

  const comprobarEstadoIncierto = useCallback(async () => {
    if (
      !encoladoIncierto ||
      !imagenIncierta ||
      encolando.current ||
      !casoDisponible ||
      errorCaso !== null ||
      cargandoImagenes ||
      imagenesDesactualizadas ||
      seguimiento.analizando !== null
    )
      return;
    encolando.current = true;
    setPreparando(true);
    setErrorOperacion(null);
    try {
      await reconciliarEncolado({
        imagenId: imagenIncierta.id,
        clave: claveIncierta.current,
        onClave: (clave) => {
          claveIncierta.current = clave;
        },
        onExito: (trabajo) => {
          setEncoladoIncierto(false);
          setImagenIncierta(null);
          seguimiento.iniciar(trabajo, imagenIncierta.id);
        },
        onIncierto: () => {
          setErrorOperacion(
            'No se pudo confirmar la solicitud. Comprueba el estado de nuevo antes de intentar otro análisis.',
          );
        },
        onFallo: () => {
          setErrorOperacion('No se pudo comprobar el estado del análisis. Reintenta la consulta.');
        },
      });
    } finally {
      encolando.current = false;
      setPreparando(false);
    }
  }, [
    encoladoIncierto,
    imagenIncierta,
    casoDisponible,
    errorCaso,
    cargandoImagenes,
    imagenesDesactualizadas,
    seguimiento,
    setErrorOperacion,
  ]);

  return { analizar, comprobarEstadoIncierto, preparando, encoladoIncierto };
}
