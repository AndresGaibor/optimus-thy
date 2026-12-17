import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTROS_ERRORES_VACIOS,
  listarErroresApp,
  obtenerErrorApp,
  obtenerEstadisticasErroresApp,
  resolverErrorApp,
  type ErrorAppDetalle,
  type ErrorAppEstadisticas,
  type ErrorAppGrupo,
  type ErrorAppLista,
  type FiltrosErroresApp,
} from '../../api/observabilidad';

export const LIMITE_ERRORES_APP = 25;

export function useErroresApp() {
  const [filtros, setFiltros] = useState<FiltrosErroresApp>(FILTROS_ERRORES_VACIOS);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [datos, setDatos] = useState<ErrorAppLista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<ErrorAppGrupo | null>(null);
  const [detalle, setDetalle] = useState<ErrorAppDetalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null);
  const [resolviendo, setResolviendo] = useState(false);
  const [estadisticas, setEstadisticas] = useState<ErrorAppEstadisticas | null>(null);
  const generacion = useRef(0);
  const generacionDetalle = useRef(0);
  const generacionEstadisticas = useRef(0);

  const cargarEstadisticas = useCallback(async () => {
    const actual = ++generacionEstadisticas.current;
    const resultado = await obtenerEstadisticasErroresApp();
    if (actual !== generacionEstadisticas.current) return;
    if (resultado.ok) setEstadisticas(resultado.data);
  }, []);

  const cargar = useCallback(
    async (mostrarCarga = true) => {
      const actual = ++generacion.current;
      if (mostrarCarga) setCargando(true);
      const resultado = await listarErroresApp(filtros, LIMITE_ERRORES_APP, desplazamiento);
      if (actual !== generacion.current) return;
      if (resultado.ok) {
        setDatos(resultado.data);
        setErrorLista(null);
      } else {
        setErrorLista(resultado.error);
      }
      setCargando(false);
    },
    [filtros, desplazamiento],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    void cargarEstadisticas();
  }, [cargarEstadisticas]);

  const cambiarFiltros = (nuevos: FiltrosErroresApp) => {
    setFiltros(nuevos);
    setDesplazamiento(0);
  };

  const abrirDetalle = useCallback(async (grupo: ErrorAppGrupo) => {
    const actual = ++generacionDetalle.current;
    setSeleccionado(grupo);
    setDetalle(null);
    setErrorDetalle(null);
    setCargandoDetalle(true);
    const resultado = await obtenerErrorApp(grupo.huella);
    if (actual !== generacionDetalle.current) return;
    if (resultado.ok) setDetalle(resultado.data);
    else setErrorDetalle(resultado.error);
    setCargandoDetalle(false);
  }, []);

  const cerrarDetalle = () => {
    generacionDetalle.current += 1;
    setSeleccionado(null);
    setDetalle(null);
    setErrorDetalle(null);
    setCargandoDetalle(false);
  };

  const resolver = useCallback(async () => {
    if (!seleccionado || resolviendo) return;
    setResolviendo(true);
    setErrorDetalle(null);
    const resultado = await resolverErrorApp(seleccionado.huella);
    if (!resultado.ok) {
      setErrorDetalle(resultado.error);
      setResolviendo(false);
      return;
    }
    const actualizado = await obtenerErrorApp(seleccionado.huella);
    if (actualizado.ok) {
      setDetalle(actualizado.data);
      setSeleccionado(actualizado.data);
    }
    setResolviendo(false);
    void cargar(false);
    void cargarEstadisticas();
  }, [cargar, cargarEstadisticas, resolviendo, seleccionado]);

  return {
    filtros,
    desplazamiento,
    setDesplazamiento,
    datos,
    cargando,
    errorLista,
    seleccionado,
    detalle,
    cargandoDetalle,
    errorDetalle,
    resolviendo,
    estadisticas,
    cargar,
    cargarEstadisticas,
    cambiarFiltros,
    abrirDetalle,
    cerrarDetalle,
    resolver,
  };
}
