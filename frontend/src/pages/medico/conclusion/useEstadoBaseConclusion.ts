import { useState } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, Paso, ResultadoCorreccion } from './compartidos';

interface ParametrosEstadoBase {
  decisionInicial: DecisionRegistrada | null | undefined;
  inciertoInicial: boolean;
}

/** Campos y setters del borrador de conclusión; separa estado de consulta y efectos. */
export function useEstadoBaseConclusion({
  decisionInicial,
  inciertoInicial,
}: ParametrosEstadoBase) {
  const conocida = decisionInicial !== undefined;
  const pasoInicial: Paso = inciertoInicial
    ? 'consulta'
    : decisionInicial
      ? 'lectura'
      : conocida
        ? 'formulario'
        : 'consulta';
  const [paso, setPaso] = useState<Paso>(pasoInicial);
  const [decision, setDecision] = useState<DecisionRegistrada | null>(
    inciertoInicial ? null : (decisionInicial ?? null),
  );
  const [categoria, setCategoria] = useState<CategoriaConclusion | ''>('');
  const [resultadoCorregido, setResultadoCorregido] = useState<ResultadoCorreccion | ''>('');
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [errorConsulta, setErrorConsulta] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(false);
  const [errorAcceso, setErrorAcceso] = useState<401 | 403 | 404 | null>(null);
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [conflictoConcurrente, setConflictoConcurrente] = useState(false);
  const [reintentoDisponible, setReintentoDisponible] = useState(false);
  const [incierto, setIncierto] = useState(inciertoInicial);
  const [avisoCierre, setAvisoCierre] = useState(false);
  return {
    conocida,
    pasoInicial,
    paso,
    setPaso,
    decision,
    setDecision,
    categoria,
    setCategoria,
    resultadoCorregido,
    setResultadoCorregido,
    nota,
    setNota,
    errores,
    setErrores,
    errorConsulta,
    setErrorConsulta,
    errorEnvio,
    setErrorEnvio,
    errorAcceso,
    setErrorAcceso,
    errorCodigo,
    setErrorCodigo,
    conflictoConcurrente,
    setConflictoConcurrente,
    reintentoDisponible,
    setReintentoDisponible,
    incierto,
    setIncierto,
    avisoCierre,
    setAvisoCierre,
  };
}
