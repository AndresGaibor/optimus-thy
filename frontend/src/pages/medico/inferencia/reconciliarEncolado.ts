import {
  encolarInferencia,
  EncoladoInseguroError,
  nuevaClaveIdempotencia,
  type Trabajo,
} from '../../../api/trabajos';

interface AccionesReconciliacion {
  imagenId: string;
  clave: string | null;
  onClave: (clave: string | null) => void;
  onExito: (trabajo: Trabajo) => void;
  onIncierto: () => void;
  onFallo: () => void;
}

/** Reenvía la misma imagen con la misma clave; el backend devuelve el trabajo existente. */
export async function reconciliarEncolado({
  imagenId,
  clave,
  onClave,
  onExito,
  onIncierto,
  onFallo,
}: AccionesReconciliacion): Promise<void> {
  const actual = clave ?? nuevaClaveIdempotencia();
  onClave(actual);
  try {
    const trabajo = await encolarInferencia(imagenId, actual);
    onClave(null);
    onExito(trabajo);
  } catch (fallo) {
    if (fallo instanceof EncoladoInseguroError) {
      onIncierto();
      return;
    }
    onClave(null);
    onFallo();
  }
}
