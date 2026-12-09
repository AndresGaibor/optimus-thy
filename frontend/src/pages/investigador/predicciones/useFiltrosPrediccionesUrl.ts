import { useCallback, useEffect, useState } from 'react';
import { DECISIONES, FILTROS_VACIOS, RESULTADOS, type FiltrosPredicciones } from './compartidos';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function leerFiltros(): FiltrosPredicciones {
  if (typeof window === 'undefined') return { ...FILTROS_VACIOS };
  const parametros = new URLSearchParams(window.location.search);
  const desde = parametros.get('desde') ?? '';
  const hasta = parametros.get('hasta') ?? '';
  const resultado = parametros.get('resultado') ?? '';
  const decision = parametros.get('decision') ?? '';
  return {
    desde: FECHA.test(desde) ? desde : '',
    hasta: FECHA.test(hasta) ? hasta : '',
    resultado: resultado in RESULTADOS ? resultado : '',
    decision: decision === 'pendiente' || decision in DECISIONES ? decision : '',
    caso: parametros.get('caso') ?? '',
    modelo: parametros.get('modelo') ?? '',
  };
}

function leerDesplazamiento(): number {
  if (typeof window === 'undefined') return 0;
  const valor = Number(new URLSearchParams(window.location.search).get('desplazamiento'));
  return Number.isInteger(valor) && valor > 0 ? valor : 0;
}

function escribirUrl(filtros: FiltrosPredicciones, desplazamiento: number): void {
  const parametros = new URLSearchParams();
  for (const clave of ['desde', 'hasta', 'resultado', 'decision', 'caso', 'modelo'] as const) {
    const valor = filtros[clave];
    if (valor) parametros.set(clave, valor);
  }
  if (desplazamiento > 0) parametros.set('desplazamiento', String(desplazamiento));
  const consulta = parametros.toString();
  const url = `${window.location.pathname}${consulta ? `?${consulta}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', url);
}

/** Filtros y página de la auditoría persistidos en la URL, sin depender del router. */
export function useFiltrosPrediccionesUrl() {
  const [filtros, setFiltros] = useState<FiltrosPredicciones>(leerFiltros);
  const [desplazamiento, setDesplazamiento] = useState(leerDesplazamiento);

  useEffect(() => {
    escribirUrl(filtros, desplazamiento);
  }, [filtros, desplazamiento]);

  useEffect(() => {
    const alVolver = () => {
      setFiltros(leerFiltros());
      setDesplazamiento(leerDesplazamiento());
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const cambiarFiltros = useCallback((siguientes: FiltrosPredicciones) => {
    setFiltros(siguientes);
    setDesplazamiento(0);
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros({ ...FILTROS_VACIOS });
    setDesplazamiento(0);
  }, []);

  const cambiarPagina = useCallback((offset: number) => {
    setDesplazamiento(Math.max(0, offset));
  }, []);

  return { filtros, desplazamiento, cambiarFiltros, limpiarFiltros, cambiarPagina };
}
