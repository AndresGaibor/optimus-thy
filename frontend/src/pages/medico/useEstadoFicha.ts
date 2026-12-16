import { useCallback, useEffect, useRef, useState } from 'react';
import {
  actualizarFicha,
  cerrarFicha,
  obtenerEstadoFicha,
  reabrirFicha,
  type CambiosFicha,
  type EstadoFicha,
  type Ficha,
} from '../../api/fichas';
import { useCargaFicha } from './useCargaFicha';

export type AccionFicha = 'cerrar' | 'reabrir';

export interface ResultadoOperacionFicha {
  ok: boolean;
  mensaje: string;
  estado?: EstadoFicha;
  conflicto?: boolean;
}

function cambiosConfirmados(ficha: Ficha | null, cambios: CambiosFicha): boolean {
  if (ficha === null) return false;
  for (const [campo, esperado] of Object.entries(cambios)) {
    const actual: unknown = Reflect.get(ficha, campo);
    if (Array.isArray(esperado)) {
      if (
        !Array.isArray(actual) ||
        actual.length !== esperado.length ||
        !esperado.every((valor) => actual.includes(valor))
      ) {
        return false;
      }
    } else if ((actual ?? null) !== esperado) {
      return false;
    }
  }
  return true;
}

/** Estado, historial y acciones de la ficha, con mutaciones y lecturas independientes. */
export function useEstadoFicha(casoId: string) {
  const carga = useCargaFicha(casoId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [exitoGuardado, setExitoGuardado] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const operando = useRef(false);
  const { setEstado, estado, cargarHistorial } = carga;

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
        const siguiente =
          accion === 'cerrar' ? await cerrarFicha(casoId) : await reabrirFicha(casoId);
        setEstado(siguiente);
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
            await carga.cargarEstado();
          }
          const mensaje = estadoConfirmado
            ? 'Conflicto de versión: se recargó el estado actual. Revisa tus cambios antes de volver a guardar.'
            : 'Conflicto de versión: no pudimos actualizar el estado actual. Tus cambios se conservan.';
          setErrorGuardado(mensaje);
          return {
            ok: false,
            mensaje,
            conflicto: true,
            ...(estadoConfirmado ? { estado: estadoConfirmado } : {}),
          };
        } else if (resultado.status === 0 || resultado.status >= 500) {
          try {
            const reconciliado = await obtenerEstadoFicha(casoId);
            if (cambiosConfirmados(reconciliado.ficha, cambios)) {
              estadoConfirmado = reconciliado;
            } else {
              setEstado(reconciliado);
            }
          } catch {
            // La mutación no se puede afirmar sin lectura de reconciliación.
          }
          if (!estadoConfirmado) {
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
    [carga.cargarEstado, cargarHistorial, casoId, estado, setEstado],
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
