import { useCallback, useState } from 'react';
import { disponibilidadAnalisis } from './inferencia/disponibilidadAnalisis';
import { useEncoladoInferencia } from './inferencia/useEncoladoInferencia';
import { useSubidaCaso } from './inferencia/useSubidaCaso';
import { useRecursosCaso } from './useRecursosCaso';
import { useSeguimientoCaso } from './useSeguimientoCaso';

/** Coordinador estable del caso: recursos independientes, subida y seguimiento de inferencias. */
export function useCasoClinico(casoId: string) {
  const recursos = useRecursosCaso(casoId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorOperacion, setErrorOperacion] = useState<string | null>(null);
  const subida = useSubidaCaso({
    casoId,
    cargarImagenes: recursos.cargarImagenes,
    cargarCaso: recursos.cargarCaso,
    alSubir: (cantidad) =>
      setAviso(cantidad === 1 ? 'Ecografía cargada y saneada.' : 'Ecografías cargadas y saneadas.'),
  });
  const seguimiento = useSeguimientoCaso({
    casoId,
    alCompletar: async () => {
      setAviso('Inferencia completada.');
      await Promise.all([recursos.cargarResultados(), recursos.cargarCaso()]);
    },
    alFallar: (mensaje) => setErrorOperacion(mensaje),
  });
  const baseDisponible =
    recursos.caso !== null &&
    recursos.errorCaso === null &&
    !recursos.cargandoImagenes &&
    !recursos.imagenesDesactualizadas &&
    seguimiento.analizando === null;
  const encolado = useEncoladoInferencia({
    casoId,
    puedeEncolar: baseDisponible,
    avisar: setAviso,
    setErrorOperacion,
    seguimiento,
    casoDisponible: recursos.caso !== null,
    errorCaso: recursos.errorCaso,
    cargandoImagenes: recursos.cargandoImagenes,
    imagenesDesactualizadas: recursos.imagenesDesactualizadas,
  });
  const { puedeAnalizar, motivoNoAnalizar } = disponibilidadAnalisis({
    casoDisponible: recursos.caso !== null,
    errorCaso: recursos.errorCaso,
    cargandoImagenes: recursos.cargandoImagenes,
    imagenesDesactualizadas: recursos.imagenesDesactualizadas,
    encoladoIncierto: encolado.encoladoIncierto,
    estadoTrabajo: seguimiento.estadoTrabajo,
    analizando: seguimiento.analizando,
  });
  const cambiarConsentimientos = useCallback(async () => {
    await Promise.all([recursos.cargarConsentimientos(), recursos.cargarCaso()]);
    setErrorOperacion(null);
  }, [recursos]);

  return {
    ...recursos,
    aviso,
    errorOperacion,
    preparando: encolado.preparando,
    encoladoIncierto: encolado.encoladoIncierto,
    comprobarEstadoIncierto: encolado.comprobarEstadoIncierto,
    trabajoInferenciaId: seguimiento.trabajoInferenciaId,
    errorConsulta: seguimiento.errorConsulta,
    analizando: seguimiento.analizando,
    estadoTrabajo: seguimiento.estadoTrabajo,
    trabajoImagenId: seguimiento.trabajoImagenId,
    errorTrabajo: seguimiento.errorTrabajo,
    reintentarConsulta: seguimiento.reintentarConsulta,
    subida,
    analizar: encolado.analizar,
    detener: seguimiento.detener,
    puedeAnalizar,
    motivoNoAnalizar,
    cambiarConsentimientos,
  };
}
