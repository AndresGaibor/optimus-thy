import { useRef, useState } from 'react';
import { crearConsentimiento, ErrorMutacionConsentimiento } from '../../api/consentimientos';
import {
  useIncertidumbreConsentimiento,
  type IncertidumbreConsentimiento,
} from './useIncertidumbreConsentimiento';

export type { IncertidumbreConsentimiento };

const PATRON_VERSION = /^[A-Za-z0-9._-]+$/;

interface UseConsentimientoDialogProps {
  abierto: boolean;
  casoId: string;
  onAbiertoChange: (abierto: boolean) => void;
  onRegistrado: () => void | Promise<void>;
  incertidumbre?: IncertidumbreConsentimiento | null | undefined;
  onIncertidumbre?: ((datos: IncertidumbreConsentimiento | null) => void) | undefined;
}

export function useConsentimientoDialog({
  abierto,
  casoId,
  onAbiertoChange,
  onRegistrado,
  incertidumbre,
  onIncertidumbre,
}: UseConsentimientoDialogProps) {
  const estado = useIncertidumbreConsentimiento({ abierto, incertidumbre, onIncertidumbre });
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);
  const { baseLegal, version, confirmacion, error, registrado, incierto } = estado;

  const registrar = async () => {
    if (enviando.current || registrado || incierto) return;
    const texto = version.trim();
    let valido = true;
    if (!baseLegal) {
      estado.setErrorFinalidad('Selecciona la finalidad aplicable.');
      valido = false;
    }
    if (texto === '' || texto.length > 32 || !PATRON_VERSION.test(texto)) {
      estado.setErrorVersion('Introduce la versión que figura en el documento firmado.');
      valido = false;
    }
    if (!confirmacion) {
      estado.setErrorConfirmacion('Confirma que registras la evidencia del consentimiento.');
      valido = false;
    }
    if (!valido) return;
    enviando.current = true;
    setGuardando(true);
    estado.setError(null);
    try {
      try {
        await crearConsentimiento(casoId, baseLegal, texto);
      } catch (fallo) {
        const esRechazo = fallo instanceof ErrorMutacionConsentimiento && fallo.tipo === 'rechazo';
        if (!esRechazo) {
          estado.marcarIncierto({ baseLegal, versionTexto: texto });
          try {
            await onRegistrado();
            estado.setError(
              'No se pudo confirmar si el consentimiento se registró. Se actualizó la lista; verifica el historial antes de volver a intentarlo.',
            );
          } catch {
            estado.setError(
              'No se pudo confirmar el registro ni actualizar la lista. Cierra y verifica el estado antes de volver a intentarlo.',
            );
          }
        } else {
          estado.setError(
            'No se pudo registrar el consentimiento. Revisa los datos e inténtalo de nuevo.',
          );
        }
        return;
      }
      estado.setRegistrado(true);
      try {
        await onRegistrado();
        onAbiertoChange(false);
      } catch {
        estado.setError(
          'El consentimiento se registró, pero no se pudo actualizar la lista. Cierra y verifica el estado antes de volver a registrarlo.',
        );
      }
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  const actualizarEstadoIncierto = async () => {
    if (guardando) return;
    setGuardando(true);
    estado.setError(null);
    try {
      await onRegistrado();
      estado.setPuedeReintentar(true);
      estado.setError(
        'Lista actualizada. Si el consentimiento aparece registrado, ciérralo; si no aparece, puedes reintentar el registro.',
      );
    } catch {
      estado.setError(
        'No se pudo actualizar la lista. Verifica el estado antes de volver a intentarlo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  return {
    ...estado,
    error,
    guardando,
    registrar,
    actualizarEstadoIncierto,
  };
}
