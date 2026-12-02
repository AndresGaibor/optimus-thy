import { useCallback, useMemo, useState } from 'react';
import {
  guardarPlantilla,
  leerPlantilla,
  restaurarPlantilla,
  type PlantillaCorreo,
} from '../../api/correo';
import type { MensajeCorreo } from './CorreoServidorForm';
import { SIN_EXCLUSION, type ExclusionCorreo } from './correoExclusion';
import {
  BORRADOR_VACIO,
  borradorDe,
  entradaDePlantilla,
  hayCambiosPlantilla,
  validarPlantilla,
  type BorradorPlantilla,
} from './plantillaCorreo';
import { useVistaPlantilla } from './useVistaPlantilla';

/**
 * Plantilla del correo de recuperación: guardada, borrador, vista previa y operaciones.
 *
 * La plantilla guardada es la última respuesta válida del servidor; el borrador conserva los dos
 * cuerpos (Diseño y HTML) y la contraseña no interviene aquí.
 */
export function usePlantillaCorreo(exclusion: ExclusionCorreo = SIN_EXCLUSION) {
  const [guardada, setGuardada] = useState<PlantillaCorreo | null>(null);
  const [borrador, setBorrador] = useState<BorradorPlantilla>(BORRADOR_VACIO);
  const [mensaje, setMensaje] = useState<MensajeCorreo | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);

  const errores = useMemo(() => validarPlantilla(borrador), [borrador]);
  const valido = Object.keys(errores).length === 0;
  const vista = useVistaPlantilla(borrador, guardada !== null, valido);

  const aplicar = useCallback((fila: PlantillaCorreo) => {
    setGuardada(fila);
    setBorrador(borradorDe(fila));
  }, []);

  const cargarPlantilla = useCallback(async () => {
    aplicar(await leerPlantilla());
  }, [aplicar]);

  const cambiar = useCallback((parcial: Partial<BorradorPlantilla>) => {
    setBorrador((actual) => ({ ...actual, ...parcial }));
  }, []);

  const descartar = useCallback(() => {
    if (!guardada || exclusion.ocupada()) return;
    setBorrador(borradorDe(guardada));
    setMensaje(null);
  }, [exclusion, guardada]);

  const guardar = useCallback(async () => {
    if (!valido || !exclusion.iniciar('plantilla')) return;
    setGuardando(true);
    setMensaje(null);
    try {
      const fila = await guardarPlantilla(entradaDePlantilla(borrador));
      aplicar(fila);
      setMensaje({ tipo: 'ok', texto: 'Plantilla guardada.' });
    } catch (fallo) {
      setMensaje({
        tipo: 'error',
        texto: fallo instanceof Error ? fallo.message : 'No se pudo guardar la plantilla.',
      });
    } finally {
      setGuardando(false);
      exclusion.terminar('plantilla');
    }
  }, [aplicar, borrador, exclusion, valido]);

  /** Devuelve `true` solo cuando el servidor confirmó la restauración. */
  const restaurar = useCallback(async () => {
    if (!exclusion.iniciar('restauracion')) return false;
    setRestaurando(true);
    setMensaje(null);
    try {
      aplicar(await restaurarPlantilla());
      setMensaje({ tipo: 'ok', texto: 'Plantilla de fábrica restaurada.' });
      return true;
    } catch (fallo) {
      setMensaje({
        tipo: 'error',
        texto: fallo instanceof Error ? fallo.message : 'No se pudo restaurar la plantilla.',
      });
      return false;
    } finally {
      setRestaurando(false);
      exclusion.terminar('restauracion');
    }
  }, [aplicar, exclusion]);

  return {
    guardada,
    borrador,
    errores,
    valido,
    sinGuardar: hayCambiosPlantilla(guardada, borrador),
    mensaje,
    guardando,
    restaurando,
    vista: vista.vista,
    vistaEstado: vista.estado,
    vistaError: vista.error,
    reintentarVista: vista.reintentar,
    cargarPlantilla,
    cambiar,
    descartar,
    guardar,
    restaurar,
    setMensaje,
  };
}
