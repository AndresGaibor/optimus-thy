import { useCallback, useEffect, useRef, useState } from 'react';
import { obtenerCaso, type CasoDetalle } from '../../api/casos';
import { listarConsentimientos, type Consentimiento } from '../../api/consentimientos';
import { listarImagenes, type ImagenCaso } from '../../api/imagenes';
import { listarResultados, type Inferencia } from '../../api/resultados';
import {
  ERROR_CASO,
  ERROR_CONSENTIMIENTOS,
  ERROR_IMAGENES,
  ERROR_RESULTADOS,
  estadoDeConsentimiento,
  hayConsentimientoAtencion,
} from './casoUtils';
export function useRecursosCaso(casoId: string) {
  const [caso, setCaso] = useState<CasoDetalle | null>(null);
  const [cargandoCaso, setCargandoCaso] = useState(true);
  const [errorCaso, setErrorCaso] = useState<string | null>(null);
  const [imagenes, setImagenes] = useState<ImagenCaso[]>([]);
  const [cargandoImagenes, setCargandoImagenes] = useState(true);
  const [errorImagenes, setErrorImagenes] = useState<string | null>(null);
  const [resultados, setResultados] = useState<Inferencia[]>([]);
  const [cargandoResultados, setCargandoResultados] = useState(true);
  const [errorResultados, setErrorResultados] = useState<string | null>(null);
  const [consentimientos, setConsentimientos] = useState<Consentimiento[]>([]);
  const [cargandoConsentimientos, setCargandoConsentimientos] = useState(true);
  const [errorConsentimientos, setErrorConsentimientos] = useState<string | null>(null);
  const [verificados, setVerificados] = useState(false);
  const peticiones = useRef({ caso: 0, imagenes: 0, resultados: 0, consentimientos: 0 });
  const cargarCaso = useCallback(async () => {
    const actual = ++peticiones.current.caso;
    if (casoId === '') return;
    setCargandoCaso(true);
    setErrorCaso(null);
    try {
      const datos = await obtenerCaso(casoId);
      if (actual !== peticiones.current.caso) return;
      setCaso(datos);
    } catch {
      if (actual !== peticiones.current.caso) return;
      setCaso(null);
      setErrorCaso(ERROR_CASO);
    } finally {
      if (actual === peticiones.current.caso) setCargandoCaso(false);
    }
  }, [casoId]);
  const cargarImagenes = useCallback(async () => {
    const actual = ++peticiones.current.imagenes;
    if (casoId === '') return;
    setCargandoImagenes(true);
    setErrorImagenes(null);
    try {
      const datos = await listarImagenes(casoId);
      if (actual !== peticiones.current.imagenes) return false;
      setImagenes(datos);
      return true;
    } catch {
      if (actual !== peticiones.current.imagenes) return false;
      setErrorImagenes(ERROR_IMAGENES);
      return false;
    } finally {
      if (actual === peticiones.current.imagenes) setCargandoImagenes(false);
    }
  }, [casoId]);
  const cargarResultados = useCallback(async () => {
    const actual = ++peticiones.current.resultados;
    if (casoId === '') return;
    setCargandoResultados(true);
    setErrorResultados(null);
    try {
      const datos = await listarResultados(casoId);
      if (actual !== peticiones.current.resultados) return;
      setResultados(datos);
    } catch {
      if (actual !== peticiones.current.resultados) return;
      setResultados([]);
      setErrorResultados(ERROR_RESULTADOS);
    } finally {
      if (actual === peticiones.current.resultados) setCargandoResultados(false);
    }
  }, [casoId]);
  const cargarConsentimientos = useCallback(async () => {
    const actual = ++peticiones.current.consentimientos;
    if (casoId === '') return;
    setCargandoConsentimientos(true);
    setErrorConsentimientos(null);
    try {
      const datos = await listarConsentimientos(casoId);
      if (actual !== peticiones.current.consentimientos) return;
      setConsentimientos(datos);
      setVerificados(true);
    } catch {
      if (actual !== peticiones.current.consentimientos) return;
      setConsentimientos([]);
      setVerificados(false);
      setErrorConsentimientos(ERROR_CONSENTIMIENTOS);
    } finally {
      if (actual === peticiones.current.consentimientos) setCargandoConsentimientos(false);
    }
  }, [casoId]);
  useEffect(() => {
    setCaso(null);
    setImagenes([]);
    setResultados([]);
    setConsentimientos([]);
    setVerificados(false);
    void cargarCaso();
    void cargarImagenes();
    void cargarResultados();
    void cargarConsentimientos();
  }, [cargarCaso, cargarImagenes, cargarResultados, cargarConsentimientos]);
  useEffect(
    () => () => {
      peticiones.current.caso += 1;
      peticiones.current.imagenes += 1;
      peticiones.current.resultados += 1;
      peticiones.current.consentimientos += 1;
    },
    [],
  );
  const tieneConsentimiento = verificados && hayConsentimientoAtencion(consentimientos);
  const consentimientoEstado = estadoDeConsentimiento(
    errorConsentimientos,
    cargandoConsentimientos,
    verificados,
    tieneConsentimiento,
  );
  return {
    caso,
    cargandoCaso,
    errorCaso,
    cargarCaso,
    imagenes,
    cargandoImagenes,
    errorImagenes,
    cargarImagenes,
    imagenesDesactualizadas: errorImagenes !== null && imagenes.length > 0,
    resultados,
    cargandoResultados,
    errorResultados,
    cargarResultados,
    consentimientos,
    cargandoConsentimientos,
    errorConsentimientos,
    consentimientoEstado,
    tieneConsentimiento,
    verificados,
    cargarConsentimientos,
  };
}
