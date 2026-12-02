import { useEffect, useRef, useState } from 'react';
import { previsualizarPlantilla } from '../../api/correo';
import {
  entradaDePlantilla,
  type BorradorPlantilla,
  type EstadoVista,
  type VistaCorreo,
} from './plantillaCorreo';

const REBOTE_VISTA = 350;
const ERROR_SIN_VISTA = 'No se pudo generar la vista previa.';
const ERROR_CON_ULTIMA =
  'No se pudo actualizar la vista previa. Se muestra la última versión disponible.';

/**
 * Vista previa compuesta por el servidor para el borrador actual.
 *
 * Conserva la última respuesta válida, marca la anterior como desactualizada al cambiar el
 * borrador, ignora respuestas fuera de orden y no pide nada para borradores inválidos.
 */
export function useVistaPlantilla(
  borrador: BorradorPlantilla,
  activo: boolean,
  valido: boolean,
): {
  vista: VistaCorreo | null;
  estado: EstadoVista;
  error: string | null;
  reintentar: () => void;
} {
  const [vista, setVista] = useState<VistaCorreo | null>(null);
  const [estado, setEstado] = useState<EstadoVista>('vacia');
  const [error, setError] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const peticion = useRef(0);
  const ultima = useRef<VistaCorreo | null>(null);
  ultima.current = vista;

  useEffect(() => {
    // Toda transición invalida la petición anterior, también al desactivar o pasar a inválido.
    const id = ++peticion.current;
    if (!activo) {
      setError(null);
      return;
    }
    setError(null);
    if (!valido) {
      setEstado(ultima.current ? 'desactualizada' : 'vacia');
      return;
    }
    setEstado(ultima.current ? 'desactualizada' : 'actualizando');
    const temporizador = setTimeout(async () => {
      setEstado('actualizando');
      try {
        const nueva = await previsualizarPlantilla(entradaDePlantilla(borrador));
        if (id !== peticion.current) return;
        setVista(nueva);
        setEstado('vigente');
        setError(null);
      } catch {
        if (id !== peticion.current) return;
        setError(ultima.current ? ERROR_CON_ULTIMA : ERROR_SIN_VISTA);
        setEstado('error');
      }
    }, REBOTE_VISTA);
    return () => {
      clearTimeout(temporizador);
      if (peticion.current === id) peticion.current += 1;
    };
  }, [borrador, activo, valido, reintento]);

  return { vista, estado, error, reintentar: () => setReintento((valor) => valor + 1) };
}
