import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import { encolarInferencia, EncoladoInseguroError } from '../../api/trabajos';
import { useSubidaEcografia } from './inferencia/useSubidaEcografia';
import { useRecursosCaso } from './useRecursosCaso';
import { useSeguimientoCaso } from './useSeguimientoCaso';

/** Coordinador estable del caso: recursos independientes, subida y seguimiento de inferencias. */
export function useCasoClinico(casoId: string) {
  const recursos = useRecursosCaso(casoId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorOperacion, setErrorOperacion] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [encoladoIncierto, setEncoladoIncierto] = useState(false);
  const encolando = useRef(false);
  const generacion = useRef(0);

  const subida = useSubidaEcografia({
    casoId,
    alSubir: async (subidas) => {
      if (subidas > 0) {
        setAviso(
          subidas === 1 ? 'Ecografía cargada y saneada.' : 'Ecografías cargadas y saneadas.',
        );
      }
      const actualizadas = await recursos.cargarImagenes();
      await recursos.cargarCaso();
      if (actualizadas === false) {
        throw new Error('No se pudo refrescar el listado de ecografías.');
      }
    },
  });

  const seguimiento = useSeguimientoCaso({
    casoId,
    alCompletar: async () => {
      setAviso('Inferencia completada.');
      await Promise.all([recursos.cargarResultados(), recursos.cargarCaso()]);
    },
    alFallar: (mensaje) => setErrorOperacion(mensaje),
  });

  const puedeAnalizar =
    recursos.caso !== null &&
    recursos.errorCaso === null &&
    recursos.verificados &&
    !recursos.cargandoConsentimientos &&
    recursos.errorConsentimientos === null &&
    !recursos.cargandoImagenes &&
    !recursos.imagenesDesactualizadas &&
    recursos.tieneConsentimiento &&
    !encoladoIncierto;

  const motivoNoAnalizar =
    recursos.caso === null || recursos.errorCaso !== null
      ? 'El caso no está disponible para iniciar una inferencia.'
      : encoladoIncierto
        ? 'No se pudo confirmar si el servidor recibió la solicitud. No vuelvas a analizar hasta verificar los resultados del caso.'
        : seguimiento.estadoTrabajo === 'sin_confirmar'
          ? 'El estado de una inferencia no se pudo confirmar. Reintenta la consulta antes de iniciar otra.'
          : seguimiento.analizando !== null
            ? 'Hay una inferencia en curso. Podrás analizar otra ecografía cuando termine.'
            : recursos.cargandoImagenes
              ? 'Actualizando las ecografías; espera a que termine antes de analizar.'
              : recursos.imagenesDesactualizadas
                ? 'El listado de ecografías no está actualizado; actualízalo antes de analizar.'
                : recursos.errorConsentimientos !== null
                  ? 'No se pudo verificar el consentimiento de atención de salud.'
                  : !recursos.verificados || recursos.cargandoConsentimientos
                    ? 'Todavía no se pudo verificar el consentimiento de atención de salud.'
                    : !recursos.tieneConsentimiento
                      ? 'No hay un consentimiento vigente de atención de salud.'
                      : null;

  const analizar = useCallback(
    async (imagen: ImagenCaso) => {
      if (!puedeAnalizar || encolando.current || seguimiento.analizando !== null) return;
      const solicitud = generacion.current;
      encolando.current = true;
      setPreparando(true);
      setErrorOperacion(null);
      try {
        const trabajo = await encolarInferencia(imagen.id);
        if (solicitud !== generacion.current) return;
        setEncoladoIncierto(false);
        seguimiento.iniciar(trabajo, imagen.id);
      } catch (fallo) {
        if (solicitud !== generacion.current) return;
        setAviso(null);
        if (fallo instanceof EncoladoInseguroError) {
          setEncoladoIncierto(true);
          setErrorOperacion(
            'No se pudo confirmar si el servidor recibió la solicitud de inferencia. No se reintentó automáticamente; revisa los resultados del caso antes de volver a intentarlo.',
          );
        } else {
          setEncoladoIncierto(false);
          setErrorOperacion('No se pudo iniciar el análisis. Revisa el caso e inténtalo de nuevo.');
        }
      } finally {
        encolando.current = false;
        setPreparando(false);
      }
    },
    [puedeAnalizar, seguimiento],
  );

  useEffect(() => {
    generacion.current += 1;
    setAviso(null);
    setErrorOperacion(null);
    setPreparando(false);
    setEncoladoIncierto(false);
    return () => {
      generacion.current += 1;
    };
  }, [casoId]);

  const cambiarConsentimientos = useCallback(async () => {
    await Promise.all([recursos.cargarConsentimientos(), recursos.cargarCaso()]);
    setErrorOperacion(null);
  }, [recursos]);

  return {
    ...recursos,
    aviso,
    errorOperacion,
    preparando,
    encoladoIncierto,
    errorConsulta: seguimiento.errorConsulta,
    analizando: seguimiento.analizando,
    estadoTrabajo: seguimiento.estadoTrabajo,
    trabajoImagenId: seguimiento.trabajoImagenId,
    errorTrabajo: seguimiento.errorTrabajo,
    reintentarConsulta: seguimiento.reintentarConsulta,
    subida,
    analizar,
    detener: seguimiento.detener,
    puedeAnalizar,
    motivoNoAnalizar,
    cambiarConsentimientos,
  };
}
