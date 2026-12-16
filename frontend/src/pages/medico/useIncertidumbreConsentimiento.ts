import { useEffect, useRef, useState } from 'react';

export interface IncertidumbreConsentimiento {
  baseLegal: string;
  versionTexto: string;
}

const MENSAJE_INCERTIDUMBRE =
  'No se pudo confirmar si el consentimiento se registró. Actualiza el estado y revisa la lista antes de volver a intentarlo.';

interface Props {
  abierto: boolean;
  incertidumbre?: IncertidumbreConsentimiento | null | undefined;
  onIncertidumbre?: ((datos: IncertidumbreConsentimiento | null) => void) | undefined;
}

/** Estado y reconciliación de un consentimiento pendiente entre aperturas del diálogo. */
export function useIncertidumbreConsentimiento({
  abierto,
  incertidumbre = null,
  onIncertidumbre,
}: Props) {
  const [baseLegal, setBaseLegal] = useState('');
  const [version, setVersion] = useState('');
  const [confirmacion, setConfirmacion] = useState(false);
  const [errorFinalidad, setErrorFinalidad] = useState<string | null>(null);
  const [errorVersion, setErrorVersion] = useState<string | null>(null);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [registrado, setRegistrado] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const [puedeReintentar, setPuedeReintentar] = useState(false);
  const teniaIncertidumbre = useRef(false);
  const generadaAqui = useRef(false);
  const reintentoManual = useRef(false);
  const hayIncertidumbre = incertidumbre !== null;
  const baseLegalIncertidumbre = incertidumbre?.baseLegal;
  const versionIncertidumbre = incertidumbre?.versionTexto;

  useEffect(() => {
    if (!abierto) {
      teniaIncertidumbre.current = hayIncertidumbre;
      return;
    }
    if (hayIncertidumbre && baseLegalIncertidumbre !== undefined) {
      teniaIncertidumbre.current = true;
      if (generadaAqui.current) {
        generadaAqui.current = false;
        return;
      }
      setBaseLegal(baseLegalIncertidumbre);
      setVersion(versionIncertidumbre ?? '');
      setConfirmacion(false);
      setErrorFinalidad(null);
      setErrorVersion(null);
      setErrorConfirmacion(null);
      setError(MENSAJE_INCERTIDUMBRE);
      setRegistrado(false);
      setIncierto(true);
      setPuedeReintentar(false);
      return;
    }
    if (teniaIncertidumbre.current) {
      teniaIncertidumbre.current = false;
      if (reintentoManual.current) {
        reintentoManual.current = false;
        setIncierto(false);
        setRegistrado(false);
        setPuedeReintentar(false);
        setConfirmacion(false);
        setError(null);
        return;
      }
      setIncierto(false);
      setRegistrado(true);
      setPuedeReintentar(false);
      setError('El consentimiento pendiente ya aparece registrado en la lista.');
      return;
    }
    setBaseLegal('');
    setVersion('');
    setConfirmacion(false);
    setErrorFinalidad(null);
    setErrorVersion(null);
    setErrorConfirmacion(null);
    setError(null);
    setRegistrado(false);
    setIncierto(false);
    setPuedeReintentar(false);
  }, [abierto, hayIncertidumbre, baseLegalIncertidumbre, versionIncertidumbre]);

  const marcarIncierto = (datos: IncertidumbreConsentimiento) => {
    setIncierto(true);
    if (onIncertidumbre) {
      generadaAqui.current = true;
      onIncertidumbre(datos);
    }
  };

  const reintentar = () => {
    reintentoManual.current = true;
    onIncertidumbre?.(null);
    setIncierto(false);
    setPuedeReintentar(false);
    setConfirmacion(false);
    setError(null);
  };

  return {
    baseLegal,
    setBaseLegal,
    version,
    setVersion,
    confirmacion,
    setConfirmacion,
    errorFinalidad,
    setErrorFinalidad,
    errorVersion,
    setErrorVersion,
    errorConfirmacion,
    setErrorConfirmacion,
    error,
    setError,
    registrado,
    setRegistrado,
    incierto,
    puedeReintentar,
    setPuedeReintentar,
    marcarIncierto,
    reintentar,
  };
}
