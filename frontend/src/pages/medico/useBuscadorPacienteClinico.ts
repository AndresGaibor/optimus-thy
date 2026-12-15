import { useCallback, useEffect, useRef, useState } from 'react';
import { useSesionOpcional } from '../../session/SessionContext';
import {
  validarConsultaIdentidad,
  type BusquedaIdentidadActiva,
  type ModoBusquedaPaciente,
} from './busquedaIdentidad';
import { useBusquedaIdentidad } from './useBusquedaIdentidad';

interface Opciones {
  incluirArchivados: boolean;
  onCambiarIncluirArchivados: (valor: boolean) => void;
  onLimpiarBusquedaCodigo: () => void;
}

/** Búsqueda clínica: modos, envío explícito y limpieza por cambio de sesión o permisos. */
export function useBuscadorPacienteClinico({
  incluirArchivados,
  onCambiarIncluirArchivados,
  onLimpiarBusquedaCodigo,
}: Opciones) {
  const [modo, setModo] = useState<ModoBusquedaPaciente>('nombre');
  const [consulta, setConsulta] = useState('');
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const identidad = useBusquedaIdentidad();
  const { busquedaActiva, setBusquedaActiva, resultado, cargando, error, ejecutar, limpiar } =
    identidad;
  const sesion = useSesionOpcional();
  const claveSesion = sesion
    ? `${sesion.usuario?.id ?? '-'}:${sesion.rolActivo ?? '-'}:${sesion.permisos.join(',')}`
    : '';
  const clavePrevia = useRef(claveSesion);

  useEffect(() => {
    if (clavePrevia.current === claveSesion) return;
    clavePrevia.current = claveSesion;
    limpiar();
    setConsulta('');
    setErrorCampo(null);
  }, [claveSesion, limpiar]);

  const cambiarConsulta = useCallback(
    (valor: string) => {
      setConsulta(valor);
      setErrorCampo(null);
      limpiar();
    },
    [limpiar],
  );

  const enviarBusqueda = useCallback(() => {
    if (modo === 'codigo') return;
    const mensaje = validarConsultaIdentidad(modo, consulta);
    if (mensaje) {
      setErrorCampo(mensaje);
      limpiar();
      return;
    }
    const activa: BusquedaIdentidadActiva = {
      tipo: modo,
      consulta: consulta.trim(),
      incluirArchivados,
      desplazamiento: 0,
    };
    setErrorCampo(null);
    setBusquedaActiva(activa);
    void ejecutar(activa);
  }, [consulta, ejecutar, incluirArchivados, limpiar, modo, setBusquedaActiva]);

  const reintentar = useCallback(() => {
    if (busquedaActiva) void ejecutar(busquedaActiva);
  }, [busquedaActiva, ejecutar]);

  const cambiarPagina = useCallback(
    (desplazamiento: number) => {
      if (!busquedaActiva) return;
      const siguiente = { ...busquedaActiva, desplazamiento };
      setBusquedaActiva(siguiente);
      void ejecutar(siguiente);
    },
    [busquedaActiva, ejecutar, setBusquedaActiva],
  );

  const cambiarIncluirArchivados = useCallback(
    (valor: boolean) => {
      onCambiarIncluirArchivados(valor);
      if (modo === 'codigo' || !busquedaActiva) return;
      const siguiente = { ...busquedaActiva, incluirArchivados: valor, desplazamiento: 0 };
      setBusquedaActiva(siguiente);
      void ejecutar(siguiente);
    },
    [busquedaActiva, ejecutar, modo, onCambiarIncluirArchivados, setBusquedaActiva],
  );

  const cambiarModo = useCallback(
    (nuevo: ModoBusquedaPaciente) => {
      if (nuevo === modo) return;
      setModo(nuevo);
      setConsulta('');
      setErrorCampo(null);
      limpiar();
      if (modo === 'codigo') onLimpiarBusquedaCodigo();
    },
    [limpiar, modo, onLimpiarBusquedaCodigo],
  );

  const reiniciar = useCallback(() => {
    setConsulta('');
    setErrorCampo(null);
    limpiar();
    onLimpiarBusquedaCodigo();
  }, [limpiar, onLimpiarBusquedaCodigo]);

  return {
    modo,
    cambiarModo,
    consulta,
    cambiarConsulta,
    enviarBusqueda,
    limpiar: reiniciar,
    resultado,
    cargando,
    error,
    errorCampo,
    busquedaActiva,
    reintentar,
    cambiarPagina,
    cambiarIncluirArchivados,
  };
}
