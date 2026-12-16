import { useCallback, useEffect, useRef, useState } from 'react';
import {
  actualizarFicha,
  cerrarFicha,
  obtenerEstadoFicha,
  reabrirFicha,
  type CambiosFicha,
  type EstadoFicha,
} from '../../api/fichas';
import {
  cambiosConfirmados,
  esConflictoVersion,
  mensajeConflictoVersion,
  type ResultadoAccionFicha,
  type ResultadoOperacionFicha,
} from './fichaReconciliacion';
import { useCargaFicha } from './useCargaFicha';

export type AccionFicha = 'cerrar' | 'reabrir';
export type { ResultadoAccionFicha, ResultadoOperacionFicha };

/** Estado, historial y acciones de la ficha, con mutaciones y lecturas independientes. */
export function useEstadoFicha(casoId: string) {
  const carga = useCargaFicha(casoId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [exitoGuardado, setExitoGuardado] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const operando = useRef(false);
  const { setEstado, estado, cargarHistorial, cargarEstado } = carga;
  useEffect(() => {
    setErrorAccion(null);
    setErrorGuardado(null);
    setExitoGuardado(null);
  }, [casoId]);
  const ejecutar = useCallback(
    async (accion: AccionFicha): Promise<ResultadoAccionFicha> => {
      if (operando.current || !estado) return { ok: false };
      operando.current = true;
      setProcesando(true);
      setErrorAccion(null);
      try {
        const siguiente =
          accion === 'cerrar'
            ? await cerrarFicha(casoId, estado.version_actual)
            : await reabrirFicha(casoId, estado.version_actual);
        setEstado(siguiente);
        await cargarHistorial();
        return { ok: true, estado: siguiente };
      } catch (fallo) {
        if (esConflictoVersion(fallo)) {
          let actualizado: EstadoFicha | undefined;
          try {
            actualizado = await obtenerEstadoFicha(casoId);
            setEstado(actualizado);
          } catch {
            await cargarEstado();
          }
          setErrorAccion(
            'La ficha cambió en otra sesión. Se actualizó el estado; revisa antes de volver a intentarlo.',
          );
          return {
            ok: false,
            conflicto: true,
            ...(actualizado ? { estado: actualizado } : {}),
          };
        }
        setErrorAccion(
          accion === 'cerrar'
            ? 'No se pudo cerrar la ficha clínica.'
            : 'No se pudo reabrir la ficha clínica.',
        );
        return { ok: false };
      } finally {
        operando.current = false;
        setProcesando(false);
      }
    },
    [cargarEstado, cargarHistorial, casoId, estado, setEstado],
  );

  const guardar = useCallback(
    async (cambios: CambiosFicha): Promise<ResultadoOperacionFicha> => {
      if (operando.current) {
        return { ok: false, mensaje: 'Hay otra operación en curso. Espera a que termine.' };
      }
      if (Object.keys(cambios).length === 0) {
        return { ok: false, mensaje: 'No hay cambios que guardar.' };
      }
      operando.current = true;
      setProcesando(true);
      setErrorGuardado(null);
      setExitoGuardado(null);
      try {
        const resultado = await actualizarFicha(casoId, cambios, estado?.version_actual);
        let estadoConfirmado: EstadoFicha | undefined;
        if (resultado.ok) {
          estadoConfirmado = resultado.estado;
        } else if (resultado.status === 409 && resultado.codigo === 'version_conflict') {
          try {
            estadoConfirmado = await obtenerEstadoFicha(casoId);
            setEstado(estadoConfirmado);
          } catch {
            await cargarEstado();
          }
          const mensaje = mensajeConflictoVersion(estadoConfirmado);
          setErrorGuardado(mensaje);
          return {
            ok: false,
            mensaje,
            conflicto: true,
            ...(estadoConfirmado ? { estado: estadoConfirmado } : {}),
          };
        } else if (resultado.status === 0 || resultado.status >= 500) {
          let reconciliado: EstadoFicha | null = null;
          try {
            reconciliado = await obtenerEstadoFicha(casoId);
          } catch {
            // La mutación no se puede afirmar sin lectura de reconciliación.
          }
          if (reconciliado && cambiosConfirmados(reconciliado.ficha, cambios)) {
            estadoConfirmado = reconciliado;
          } else if (reconciliado) {
            setEstado(reconciliado);
            const mensaje =
              'No pudimos confirmar que los cambios se aplicaron; se recargó el estado actual. Revisa tu borrador antes de reintentar.';
            setErrorGuardado(mensaje);
            return { ok: false, mensaje, conflicto: true, estado: reconciliado };
          } else {
            const mensaje =
              'No pudimos confirmar si se guardaron los cambios. El borrador se conserva; revisa el estado antes de reintentar.';
            setErrorGuardado(mensaje);
            return { ok: false, mensaje };
          }
        } else {
          setErrorGuardado(resultado.mensaje);
          return { ok: false, mensaje: resultado.mensaje };
        }

        if (!estadoConfirmado) {
          const mensaje = 'No pudimos confirmar el guardado de los cambios.';
          setErrorGuardado(mensaje);
          return { ok: false, mensaje };
        }
        setEstado(estadoConfirmado);
        const historialActualizado = await cargarHistorial();
        const mensaje = historialActualizado
          ? estadoConfirmado.version_actual !== undefined
            ? `Ficha guardada. Versión ${estadoConfirmado.version_actual}.`
            : 'Ficha guardada.'
          : 'Cambios guardados. No pudimos actualizar el historial.';
        setExitoGuardado(mensaje);
        return { ok: true, mensaje, estado: estadoConfirmado };
      } finally {
        operando.current = false;
        setProcesando(false);
      }
    },
    [cargarEstado, cargarHistorial, casoId, estado, setEstado],
  );

  const reintentarHistorial = useCallback(async () => {
    const actualizado = await cargarHistorial();
    if (actualizado && exitoGuardado === 'Cambios guardados. No pudimos actualizar el historial.') {
      setExitoGuardado('Cambios guardados. Historial actualizado.');
    }
    return actualizado;
  }, [cargarHistorial, exitoGuardado]);

  return {
    estado: carga.estado,
    versiones: carga.versiones,
    cargandoEstado: carga.cargandoEstado,
    cargandoHistorial: carga.cargandoHistorial,
    errorEstado: carga.errorEstado,
    errorHistorial: carga.errorHistorial,
    cargarEstado: carga.cargarEstado,
    cargarHistorial,
    reintentarHistorial,
    errorAccion,
    errorGuardado,
    exitoGuardado,
    procesando,
    ejecutar,
    guardar,
  };
}
