import { useCallback, useEffect, useRef, useState } from 'react';
import {
  actualizarFicha,
  cerrarFicha,
  obtenerHistorialFicha,
  reabrirFicha,
  type CambiosFicha,
} from '../../api/fichas';
import { useCargaFicha } from './useCargaFicha';

export type AccionFicha = 'cerrar' | 'reabrir';

/** Estado, historial y acciones de la ficha, con una sola operación en curso a la vez. */
export function useEstadoFicha(casoId: string) {
  const carga = useCargaFicha(casoId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [exitoGuardado, setExitoGuardado] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const operando = useRef(false);
  const { setEstado, setVersiones, setErrorHistorial, cargarHistorial, estado } = carga;

  useEffect(() => {
    setErrorAccion(null);
    setErrorGuardado(null);
    setExitoGuardado(null);
  }, [casoId]);

  const ejecutar = useCallback(
    async (accion: AccionFicha): Promise<boolean> => {
      if (operando.current || !estado) return false;
      operando.current = true;
      setProcesando(true);
      setErrorAccion(null);
      try {
        setEstado(accion === 'cerrar' ? await cerrarFicha(casoId) : await reabrirFicha(casoId));
        await cargarHistorial();
        return true;
      } catch {
        setErrorAccion(
          accion === 'cerrar'
            ? 'No se pudo cerrar la ficha clínica.'
            : 'No se pudo reabrir la ficha clínica.',
        );
        return false;
      } finally {
        operando.current = false;
        setProcesando(false);
      }
    },
    [cargarHistorial, casoId, estado, setEstado],
  );

  const guardar = useCallback(
    async (cambios: CambiosFicha): Promise<{ ok: boolean; mensaje: string }> => {
      if (operando.current) {
        return { ok: false, mensaje: 'Hay otra operación en curso. Espera a que termine.' };
      }
      operando.current = true;
      setProcesando(true);
      setErrorGuardado(null);
      setExitoGuardado(null);
      try {
        const resultado = await actualizarFicha(casoId, cambios);
        if (!resultado.ok) {
          setErrorGuardado(resultado.mensaje);
          return { ok: false, mensaje: resultado.mensaje };
        }
        setEstado(resultado.estado);
        const nuevas = await obtenerHistorialFicha(casoId);
        setVersiones(nuevas);
        setErrorHistorial(null);
        const version = nuevas[0]?.version;
        const mensaje =
          version !== undefined ? `Ficha guardada. Versión ${version}.` : 'Ficha guardada.';
        setExitoGuardado(mensaje);
        return { ok: true, mensaje };
      } catch {
        const mensaje = 'No se pudo guardar la ficha clínica.';
        setErrorGuardado(mensaje);
        return { ok: false, mensaje };
      } finally {
        operando.current = false;
        setProcesando(false);
      }
    },
    [casoId, setEstado, setErrorHistorial, setVersiones],
  );

  return {
    estado: carga.estado,
    versiones: carga.versiones,
    cargandoEstado: carga.cargandoEstado,
    cargandoHistorial: carga.cargandoHistorial,
    errorEstado: carga.errorEstado,
    errorHistorial: carga.errorHistorial,
    cargarEstado: carga.cargarEstado,
    cargarHistorial: carga.cargarHistorial,
    errorAccion,
    errorGuardado,
    exitoGuardado,
    procesando,
    ejecutar,
    guardar,
  };
}
