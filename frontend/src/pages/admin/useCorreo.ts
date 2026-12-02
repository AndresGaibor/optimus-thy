import { useCallback, useEffect, useState } from 'react';
import { useGuardiaCorreo } from './useGuardiaCorreo';
import { usePlantillaCorreo } from './usePlantillaCorreo';
import { useServidorCorreo } from './useServidorCorreo';

function textoDe(fallo: unknown, porDefecto: string): string {
  return fallo instanceof Error ? fallo.message : porDefecto;
}

/** Estado y acciones de la administración del correo: servidor y plantilla. */
export function useCorreo() {
  // Una sola guardia para servidor y plantilla: guardar, restaurar y probar comparten bloqueo.
  const guardia = useGuardiaCorreo();
  const servidor = useServidorCorreo(guardia);
  const plantilla = usePlantillaCorreo(guardia);
  const { cargarServidor } = servidor;
  const { cargarPlantilla } = plantilla;

  const [cargandoServidor, setCargandoServidor] = useState(true);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [cargandoPlantilla, setCargandoPlantilla] = useState(true);
  const [errorPlantilla, setErrorPlantilla] = useState<string | null>(null);

  const recargarServidor = useCallback(async () => {
    setCargandoServidor(true);
    setErrorServidor(null);
    try {
      await cargarServidor();
    } catch (fallo) {
      setErrorServidor(textoDe(fallo, 'No se pudo cargar la configuración del correo.'));
    } finally {
      setCargandoServidor(false);
    }
  }, [cargarServidor]);

  const recargarPlantilla = useCallback(async () => {
    setCargandoPlantilla(true);
    setErrorPlantilla(null);
    try {
      await cargarPlantilla();
    } catch (fallo) {
      setErrorPlantilla(textoDe(fallo, 'No se pudo cargar la plantilla del correo.'));
    } finally {
      setCargandoPlantilla(false);
    }
  }, [cargarPlantilla]);

  useEffect(() => {
    void recargarServidor();
    void recargarPlantilla();
  }, [recargarServidor, recargarPlantilla]);

  const ocupado = guardia.clave !== null;

  /** Guarda el servidor solo si no hay otra operación reservada. */
  const guardarServidor = async () => {
    if (guardia.ocupada()) return;
    await servidor.guardarServidor();
  };

  /** Envía la prueba de la pestaña del servidor sin solaparse con otra operación. */
  const enviarPrueba = async () => {
    if (guardia.ocupada()) return;
    await servidor.enviarPrueba();
  };

  /** Envía la prueba de la pestaña de la plantilla con su propio mensaje. */
  const enviarPruebaPlantilla = async () => {
    if (guardia.ocupada()) return;
    await servidor.enviarPruebaPlantilla(plantilla.setMensaje);
  };

  return {
    servidor,
    plantilla,
    ocupado,
    cargandoServidor,
    errorServidor,
    recargarServidor,
    cargandoPlantilla,
    errorPlantilla,
    recargarPlantilla,
    guardarServidor,
    enviarPrueba,
    enviarPruebaPlantilla,
  };
}
