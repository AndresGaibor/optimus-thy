import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ErrorTablero,
  obtenerActividad,
  obtenerTablero,
  type DiasTablero,
} from '../../api/tablero';
import { useSession } from '../../session/SessionContext';
import {
  comoErrorTablero,
  errorPeriodoPendiente,
  esAborto,
  INICIAL,
  nuevoControl,
  separarRespuesta,
  type AccionesTablero,
  type EstadoTablero,
} from './tablero-estado';

/** Dos instantáneas independientes (global y actividad); un id monótono por scope descarta respuestas tardías. */
export function useTablero(escenario: string | null): [EstadoTablero, AccionesTablero] {
  const { renovarSesion } = useSession();
  const [estado, setEstado] = useState<EstadoTablero>(INICIAL);
  const idGlobal = useRef(0);
  const idActividad = useRef(0);
  const abortoGlobal = useRef<AbortController | null>(null);
  const abortoActividad = useRef<AbortController | null>(null);
  const diasSolicitados = useRef<DiasTablero>(7);
  const diasVisibles = useRef<DiasTablero | null>(null);

  const cancelarTodo = useCallback(() => {
    idGlobal.current += 1;
    idActividad.current += 1;
    abortoGlobal.current?.abort();
    abortoActividad.current?.abort();
  }, []);

  const manejarBloqueo = useCallback(
    (error: ErrorTablero): boolean => {
      if (error.tipo !== 'sesion' && error.tipo !== 'permiso') return false;
      // Ninguna cifra protegida sobrevive a la invalidación de la sesión o del permiso.
      cancelarTodo();
      diasVisibles.current = null;
      setEstado({ ...INICIAL, refrescando: false, bloqueo: error.tipo });
      if (error.tipo === 'sesion') void renovarSesion();
      return true;
    },
    [cancelarTodo, renovarSesion],
  );

  const cargarGlobal = useCallback(() => {
    const id = ++idGlobal.current;
    const idAct = ++idActividad.current;
    const dias = diasSolicitados.current;
    abortoActividad.current?.abort();
    const controlador = nuevoControl(abortoGlobal);
    setEstado((previo) => ({
      ...previo,
      refrescando: true,
      cargandoActividad: false,
      errorGlobal: null,
      errorActividad: null,
    }));
    obtenerTablero(dias, escenario, controlador.signal)
      .then((datos) => {
        if (id !== idGlobal.current) return;
        const { global, actividad } = separarRespuesta(datos);
        const aplicarActividad = idAct === idActividad.current;
        if (aplicarActividad) diasVisibles.current = dias;
        setEstado((previo) => ({
          ...previo,
          global,
          actividad: aplicarActividad ? actividad : previo.actividad,
          refrescando: false,
        }));
      })
      .catch((error: unknown) => {
        if (esAborto(error) || id !== idGlobal.current) return;
        const fallo = comoErrorTablero(error);
        if (manejarBloqueo(fallo)) return;
        const sigueActividad = idAct === idActividad.current;
        setEstado((previo) => ({
          ...previo,
          refrescando: false,
          errorGlobal: fallo,
          errorActividad: errorPeriodoPendiente(previo, fallo, sigueActividad),
        }));
      });
  }, [escenario, manejarBloqueo]);

  const cargarActividad = useCallback(
    (dias: DiasTablero) => {
      const id = ++idActividad.current;
      const controlador = nuevoControl(abortoActividad);
      setEstado((previo) => ({
        ...previo,
        diasSolicitados: dias,
        cargandoActividad: true,
        errorActividad: null,
      }));
      obtenerActividad(dias, escenario, controlador.signal)
        .then((actividad) => {
          if (id !== idActividad.current) return;
          diasVisibles.current = dias;
          setEstado((previo) => ({ ...previo, actividad, cargandoActividad: false }));
        })
        .catch((error: unknown) => {
          if (esAborto(error) || id !== idActividad.current) return;
          const fallo = comoErrorTablero(error);
          if (manejarBloqueo(fallo)) return;
          setEstado((previo) => ({ ...previo, cargandoActividad: false, errorActividad: fallo }));
        });
    },
    [escenario, manejarBloqueo],
  );

  const cambiarPeriodo = useCallback(
    (dias: DiasTablero) => {
      if (dias === diasSolicitados.current) return;
      diasSolicitados.current = dias;
      if (dias === diasVisibles.current) {
        idActividad.current += 1;
        abortoActividad.current?.abort();
        setEstado((previo) => ({
          ...previo,
          diasSolicitados: dias,
          cargandoActividad: false,
          errorActividad: null,
        }));
        return;
      }
      cargarActividad(dias);
    },
    [cargarActividad],
  );

  const reintentarActividad = useCallback(() => {
    cargarActividad(diasSolicitados.current);
  }, [cargarActividad]);

  useEffect(() => {
    cargarGlobal();
    return cancelarTodo;
  }, [cargarGlobal, cancelarTodo]);

  return [estado, { actualizar: cargarGlobal, cambiarPeriodo, reintentarActividad }];
}
