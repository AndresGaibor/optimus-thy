import { useCallback, useReducer, useRef } from 'react';
import {
  guardarConfiguracion,
  leerConfiguracion,
  probarEnvio,
  type ConfiguracionCorreo,
} from '../../api/correo';
import type { MensajeCorreo } from './CorreoServidorForm';
import { decidirRefresco, entradaDe, hayCambios, validarServidor } from './correoServidor';
import { ESTADO_INICIAL, reducirServidor } from './correoServidorEstado';
import { SIN_EXCLUSION, type ExclusionCorreo } from './correoExclusion';

type Publicar = (mensaje: MensajeCorreo | null) => void;

/**
 * Servidor SMTP: configuración guardada, borrador editable y envío de la prueba.
 *
 * La configuración guardada alimenta el panel de estado; el borrador es lo que el administrador
 * edita y nunca se pisa con metadatos.
 */
export function useServidorCorreo(exclusion: ExclusionCorreo = SIN_EXCLUSION) {
  const [estado, despachar] = useReducer(reducirServidor, ESTADO_INICIAL);
  const { guardada, borrador, password, puertoTexto } = estado;
  const sinGuardar =
    guardada && borrador ? hayCambios(guardada, borrador, password, puertoTexto) : false;

  const contexto = useRef({ guardada, sinGuardar });
  contexto.current = { guardada, sinGuardar };

  const cargarServidor = useCallback(async () => {
    const servidor = await leerConfiguracion();
    despachar({ tipo: 'cargar', servidor });
    return servidor;
  }, []);

  const refrescarEstado = useCallback(async () => {
    try {
      const servidor = await leerConfiguracion();
      const decision = decidirRefresco(
        contexto.current.guardada,
        servidor,
        contexto.current.sinGuardar,
      );
      despachar({ tipo: 'refresco', servidor, ...decision });
    } catch {
      despachar({
        tipo: 'avisoEstado',
        texto: 'No se pudo actualizar el estado registrado de la última prueba.',
      });
    }
  }, []);

  const guardarServidor = useCallback(async () => {
    if (!borrador) return;
    const problemas = validarServidor(
      borrador,
      puertoTexto,
      password,
      guardada?.tiene_password ?? false,
    );
    despachar({ tipo: 'errores', errores: problemas });
    if (Object.keys(problemas).length > 0) return;
    if (!exclusion.iniciar('servidor')) return;

    despachar({ tipo: 'guardando', valor: true });
    try {
      const guardado = await guardarConfiguracion(entradaDe(borrador, puertoTexto, password));
      despachar({ tipo: 'guardado', servidor: guardado });
    } catch (fallo) {
      despachar({
        tipo: 'errorGuardado',
        texto: fallo instanceof Error ? fallo.message : 'No se pudo guardar.',
      });
    } finally {
      despachar({ tipo: 'guardando', valor: false });
      exclusion.terminar('servidor');
    }
  }, [borrador, exclusion, guardada, password, puertoTexto]);

  const ejecutarPrueba = useCallback(
    async (publicar: Publicar, textoExito: (destinatario: string) => string) => {
      despachar({ tipo: 'probando', valor: true });
      publicar(null);
      try {
        const { destinatario } = await probarEnvio();
        publicar({ tipo: 'ok', texto: textoExito(destinatario) });
      } catch (fallo) {
        publicar({
          tipo: 'error',
          texto: fallo instanceof Error ? fallo.message : 'No se pudo enviar la prueba.',
        });
      } finally {
        // El bloqueo se mantiene hasta terminar de actualizar el estado registrado.
        await refrescarEstado();
        despachar({ tipo: 'probando', valor: false });
        exclusion.terminar('prueba');
      }
    },
    [exclusion, refrescarEstado],
  );

  const probar = useCallback(
    async (publicar: Publicar, textoExito: (destinatario: string) => string, limpio: boolean) => {
      const actual = contexto.current.guardada;
      if (limpio && contexto.current.sinGuardar) return;
      if (!actual?.activo || !actual.tiene_password) return;
      if (!exclusion.iniciar('prueba')) return;
      await ejecutarPrueba(publicar, textoExito);
    },
    [ejecutarPrueba, exclusion],
  );

  return {
    ...estado,
    sinGuardar,
    cargarServidor,
    refrescarEstado,
    guardarServidor,
    enviarPrueba: () =>
      probar(
        (mensaje) => despachar({ tipo: 'mensajePrueba', mensaje }),
        (destinatario) => `Correo de prueba enviado a ${destinatario}.`,
        true,
      ),
    /** La misma prueba desde la pestaña de la plantilla, con su mensaje propio. */
    enviarPruebaPlantilla: (publicar: Publicar) =>
      probar(
        publicar,
        (destinatario) => `Correo de prueba con la plantilla actual enviado a ${destinatario}.`,
        false,
      ),
    cambiar: (parcial: Partial<ConfiguracionCorreo>) => despachar({ tipo: 'cambiar', parcial }),
    cambiarPuerto: (texto: string) => despachar({ tipo: 'puerto', texto }),
    elegirPreset: (valor: 'gmail' | 'otro') => despachar({ tipo: 'preset', valor }),
    setPassword: (valor: string) => despachar({ tipo: 'password', valor }),
    descartar: () => despachar({ tipo: 'descartar' }),
  };
}
