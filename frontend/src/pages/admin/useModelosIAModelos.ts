import { useCallback, useEffect, useRef, useState } from 'react';
import { listarModelos, type ModeloIA } from '../../api/modelos';
import { mensajeDeFallo, versionRegistrada } from './modelosIA';

/**
 * Listado de modelos de IA y reconciliación con el servidor.
 *
 * Mantiene la carga fuera del hook de operaciones para que cada archivo respete el límite de
 * tamaño y para que la conciliación pueda probarse con el resto del listado.
 */
export function useModelosIAModelos() {
  const [modelos, setModelos] = useState<ModeloIA[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const cargandoRef = useRef(false);

  const cargar = useCallback(async () => {
    if (cargandoRef.current) return;
    cargandoRef.current = true;
    setCargando(true);
    setErrorCarga(null);
    try {
      setModelos(await listarModelos());
    } catch (fallo) {
      setErrorCarga(mensajeDeFallo(fallo, 'No se pudieron cargar los modelos.'));
    } finally {
      cargandoRef.current = false;
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const sincronizar = useCallback(async (): Promise<boolean> => {
    try {
      setModelos(await listarModelos());
      setErrorCarga(null);
      return true;
    } catch {
      return false;
    }
  }, []);

  const conciliarRegistro = useCallback(
    async (
      nombre: string,
      version: string,
      idsPrevios: ReadonlySet<string>,
    ): Promise<ModeloIA | null> => {
      try {
        const listado = await listarModelos();
        setModelos(listado);
        return versionRegistrada(listado, nombre, version, idsPrevios);
      } catch {
        return null;
      }
    },
    [],
  );

  return {
    modelos,
    setModelos,
    cargando,
    errorCarga,
    cargar,
    sincronizar,
    conciliarRegistro,
  };
}
