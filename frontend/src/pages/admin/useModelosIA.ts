import { useCallback, useRef, useState } from 'react';
import { activarModelo, FalloSubidaModelo, subirModelo, type ModeloIA } from '../../api/modelos';
import { idsDeVersion, mensajeDeFallo } from './modelosIA';
import type { OperacionModelos, ParametrosSubida, ResultadoActivacion } from './modelosTipos';
import { useModelosIAModelos } from './useModelosIAModelos';

const ESTADO_INCIERTO =
  'No se pudo confirmar si el modelo quedó registrado. Revisa la lista antes de volver a subir.';

/**
 * Modelos de IA: registro por trozos y activación, con una sola operación a la vez.
 *
 * No cambia el modelo activo de forma optimista: tras activar vuelve a consultar el listado y,
 * si esa consulta falla, lo informa en lugar de garantizar un estado que no pudo comprobar.
 */
export function useModelosIA() {
  const { modelos, setModelos, cargando, errorCarga, cargar, sincronizar, conciliarRegistro } =
    useModelosIAModelos();
  const [aviso, setAviso] = useState<string | null>(null);
  const [operacion, setOperacion] = useState<OperacionModelos>(null);
  const ocupado = useRef(false);
  const modelosRef = useRef<ModeloIA[]>([]);
  modelosRef.current = modelos;

  const registrar = useCallback(
    (modelo: ModeloIA) => {
      setModelos((actuales) => [modelo, ...actuales.filter((fila) => fila.id !== modelo.id)]);
      setAviso(
        `Se registró ${modelo.nombre} ${modelo.version}.${
          modelo.activo ? '' : ' La nueva versión está inactiva.'
        }`,
      );
    },
    [setModelos],
  );

  const subir = useCallback(
    async (parametros: ParametrosSubida): Promise<ModeloIA> => {
      if (ocupado.current) throw new Error('Hay otra operación en curso.');
      ocupado.current = true;
      setOperacion('subida');
      const previos = idsDeVersion(modelosRef.current, parametros.nombre, parametros.version);
      try {
        const modelo = await subirModelo(
          parametros.archivo,
          parametros.nombre,
          parametros.version,
          parametros.alProgreso,
          parametros.alEtapa,
          parametros.alProgresoServidor,
        );
        registrar(modelo);
        return modelo;
      } catch (fallo) {
        // Solo un cierre con respuesta perdida puede reconciliarse. Un rechazo HTTP explícito
        // conserva el formulario y nunca se convierte en éxito.
        const conciliable =
          fallo instanceof FalloSubidaModelo && fallo.incierto && fallo.fase === 'cierre';
        if (!conciliable) throw fallo;
        const encontrado = await conciliarRegistro(parametros.nombre, parametros.version, previos);
        if (encontrado) {
          registrar(encontrado);
          return encontrado;
        }
        throw new Error(ESTADO_INCIERTO);
      } finally {
        ocupado.current = false;
        setOperacion(null);
      }
    },
    [conciliarRegistro, registrar],
  );

  const activar = useCallback(
    async (modelo: ModeloIA): Promise<ResultadoActivacion> => {
      if (ocupado.current) return { ok: false, mensaje: 'Hay otra operación en curso.' };
      ocupado.current = true;
      setOperacion('activacion');
      try {
        const activado = await activarModelo(modelo.id);
        setModelos((actuales) =>
          actuales.map((fila) => ({ ...fila, activo: fila.id === activado.id })),
        );
        setAviso(`Se activó ${activado.nombre} ${activado.version}.`);
        await sincronizar();
        return { ok: true };
      } catch (fallo) {
        const confirmado = await sincronizar();
        return {
          ok: false,
          mensaje: mensajeDeFallo(fallo, 'No se pudo activar el modelo.'),
          estadoNoConfirmado: !confirmado,
        };
      } finally {
        ocupado.current = false;
        setOperacion(null);
      }
    },
    [setModelos, sincronizar],
  );

  const cerrarAviso = useCallback(() => setAviso(null), []);

  return { modelos, cargando, errorCarga, aviso, operacion, cargar, subir, activar, cerrarAviso };
}
