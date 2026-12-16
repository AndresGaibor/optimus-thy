import type { MutableRefObject } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, Paso, ResultadoCorreccion } from './compartidos';
import { sinClavesErrores, validarConclusion } from './validacion';

interface ParametrosAcciones {
  decision: DecisionRegistrada | null;
  conocida: boolean;
  paso: Paso;
  categoria: CategoriaConclusion | '';
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  avisoCierre: boolean;
  incierto: boolean;
  inciertoInicial: boolean;
  permitido: boolean;
  puedeEscribir: boolean;
  enviando: boolean;
  enviandoRef: MutableRefObject<boolean>;
  resultadoOriginal: string;
  onAbiertaChange: (abierta: boolean) => void;
  setPaso: (paso: Paso) => void;
  setIncierto: (incierto: boolean) => void;
  setCategoria: (categoria: CategoriaConclusion | '') => void;
  setResultadoCorregido: (resultado: ResultadoCorreccion | '') => void;
  setNota: (nota: string) => void;
  setErrores: (errores: Errores | ((previos: Errores) => Errores)) => void;
  setErrorConsulta: (error: boolean) => void;
  setErrorEnvio: (error: boolean) => void;
  setErrorCodigo: (codigo: string | null) => void;
  setAvisoCierre: (aviso: boolean) => void;
}

/** Acciones del borrador de conclusión: cierre advertido, cambios de campos y revisión. */
export function useAccionesConclusion({
  decision,
  conocida,
  paso,
  categoria,
  resultadoCorregido,
  nota,
  avisoCierre,
  incierto,
  inciertoInicial,
  permitido,
  puedeEscribir,
  enviando,
  enviandoRef,
  resultadoOriginal,
  onAbiertaChange,
  setPaso,
  setIncierto,
  setCategoria,
  setResultadoCorregido,
  setNota,
  setErrores,
  setErrorConsulta,
  setErrorEnvio,
  setErrorCodigo,
  setAvisoCierre,
}: ParametrosAcciones) {
  function limpiarBorrador() {
    setCategoria('');
    setResultadoCorregido('');
    setNota('');
    setErrores({});
    setErrorEnvio(false);
    setErrorCodigo(null);
    setAvisoCierre(false);
  }

  function cerrarSinGuardar() {
    limpiarBorrador();
    setErrorConsulta(false);
    setIncierto(inciertoInicial);
    setPaso(decision ? 'lectura' : conocida ? 'formulario' : 'consulta');
    onAbiertaChange(false);
  }

  function cambiarApertura(siguiente: boolean) {
    if (siguiente && !permitido) return;
    if (!siguiente && (enviandoRef.current || enviando)) return;
    if (!siguiente) {
      const hayBorrador =
        !decision &&
        (paso === 'formulario' || paso === 'confirmacion') &&
        (categoria !== '' || resultadoCorregido !== '' || nota.trim() !== '');
      if (avisoCierre) return;
      if (hayBorrador) {
        setAvisoCierre(true);
        return;
      }
      limpiarBorrador();
      setErrorConsulta(false);
      setIncierto(inciertoInicial);
      setPaso(decision ? 'lectura' : conocida ? 'formulario' : 'consulta');
      onAbiertaChange(false);
      return;
    }
    onAbiertaChange(true);
  }

  function cambiarCategoria(siguiente: CategoriaConclusion | '') {
    setCategoria(siguiente);
    if (siguiente !== 'corrige') setResultadoCorregido('');
    setErrores((previos) =>
      sinClavesErrores(
        previos,
        'categoria',
        ...(siguiente !== 'corrige' ? (['resultadoCorregido'] as const) : []),
      ),
    );
  }

  function cambiarResultadoCorregido(siguiente: ResultadoCorreccion | '') {
    setResultadoCorregido(siguiente);
    setErrores((previos) => sinClavesErrores(previos, 'resultadoCorregido'));
  }

  function cambiarNota(valor: string) {
    setNota(valor);
    setErrores((previos) => sinClavesErrores(previos, 'nota'));
  }

  function revisar() {
    if (!permitido || !puedeEscribir || enviandoRef.current || incierto) return;
    const siguientes = validarConclusion(categoria, nota, resultadoCorregido, resultadoOriginal);
    setErrores(siguientes);
    if (Object.keys(siguientes).length === 0) {
      setPaso('confirmacion');
      setErrorEnvio(false);
      setErrorCodigo(null);
    }
  }

  return {
    cambiarApertura,
    cambiarCategoria,
    cambiarResultadoCorregido,
    cambiarNota,
    revisar,
    cerrarSinGuardar,
    volver: () => {
      setPaso('formulario');
      setAvisoCierre(false);
    },
    seguirEditando: () => setAvisoCierre(false),
  };
}
