import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import type { Ficha } from '../../api/fichas';
import {
  construirCambios,
  formularioDesdeFicha,
  validarFormularioFicha,
  type ErroresFicha,
  type FormularioFicha,
} from './fichaFormulario';

interface DatosFormulario {
  baseline: FormularioFicha | null;
  valores: FormularioFicha | null;
}

interface ResultadoGuardado {
  ok: boolean;
  mensaje?: string;
}

type GuardarFicha = () => Promise<ResultadoGuardado>;
type NavegacionPendiente = { continuar: () => void };
type ResolucionNavegacion = 'seguir' | 'descartar' | 'guardar';

interface FichaContextValue {
  casoId: string;
  baseline: FormularioFicha | null;
  valores: FormularioFicha | null;
  errores: ErroresFicha;
  dirty: boolean;
  puedeGuardarDesdeGuardia: boolean;
  errorNavegacion: string | null;
  hayNavegacionPendiente: boolean;
  setValores: Dispatch<SetStateAction<FormularioFicha>>;
  inicializar(ficha: Ficha | null): void;
  confirmarGuardado(ficha: Ficha | null): void;
  actualizarBaseline(ficha: Ficha | null): void;
  descartar(): void;
  registrarGuardar(guardar: GuardarFicha): () => void;
  solicitarNavegacion(continuar: () => void): void;
  resolverNavegacion(resolucion: ResolucionNavegacion): Promise<void>;
}

const ContextoFicha = createContext<FichaContextValue | null>(null);

/** Mantiene el borrador solo en memoria y aislado por identificador de caso. */
export function FichaContextProvider({
  casoId,
  children,
}: {
  casoId: string;
  children: ReactNode;
}) {
  return (
    <ProveedorPorCaso key={casoId} casoId={casoId}>
      {children}
    </ProveedorPorCaso>
  );
}

function ProveedorPorCaso({ casoId, children }: { casoId: string; children: ReactNode }) {
  const [datos, setDatos] = useState<DatosFormulario>({ baseline: null, valores: null });
  const [pendiente, setPendiente] = useState<NavegacionPendiente | null>(null);
  const [errorNavegacion, setErrorNavegacion] = useState<string | null>(null);
  const [hayGuardar, setHayGuardar] = useState(false);
  const guardarRef = useRef<GuardarFicha | null>(null);

  const inicializar = useCallback((ficha: Ficha | null) => {
    setDatos((actuales) => {
      if (actuales.baseline !== null) return actuales;
      const valores = formularioDesdeFicha(ficha);
      return { baseline: valores, valores };
    });
  }, []);

  const confirmarGuardado = useCallback((ficha: Ficha | null) => {
    setDatos((actuales) => {
      const valores = ficha ? formularioDesdeFicha(ficha) : actuales.valores;
      return { baseline: valores, valores };
    });
  }, []);

  const actualizarBaseline = useCallback((ficha: Ficha | null) => {
    setDatos((actuales) => ({
      baseline: formularioDesdeFicha(ficha),
      valores: actuales.valores,
    }));
  }, []);

  const descartar = useCallback(() => {
    setDatos((actuales) => ({
      baseline: actuales.baseline,
      valores: actuales.baseline
        ? { ...actuales.baseline, focos_ecogenicos: [...actuales.baseline.focos_ecogenicos] }
        : null,
    }));
  }, []);

  const setValores: Dispatch<SetStateAction<FormularioFicha>> = useCallback((siguiente) => {
    setDatos((actuales) => {
      if (actuales.valores === null) return actuales;
      const valores = typeof siguiente === 'function' ? siguiente(actuales.valores) : siguiente;
      return { ...actuales, valores };
    });
  }, []);

  const registrarGuardar = useCallback((guardar: GuardarFicha) => {
    guardarRef.current = guardar;
    setHayGuardar(true);
    return () => {
      if (guardarRef.current === guardar) {
        guardarRef.current = null;
        setHayGuardar(false);
      }
    };
  }, []);

  const dirty =
    datos.baseline !== null &&
    datos.valores !== null &&
    Object.keys(construirCambios(datos.baseline, datos.valores)).length > 0;
  const errores = useMemo(
    () => (datos.valores ? validarFormularioFicha(datos.valores) : {}),
    [datos.valores],
  );
  const puedeGuardarDesdeGuardia = dirty && hayGuardar && Object.keys(errores).length === 0;

  const solicitarNavegacion = useCallback(
    (continuar: () => void) => {
      if (!dirty) {
        continuar();
        return;
      }
      setErrorNavegacion(null);
      setPendiente((actual) => actual ?? { continuar });
    },
    [dirty],
  );

  const resolverNavegacion = useCallback(
    async (resolucion: ResolucionNavegacion) => {
      const actual = pendiente;
      if (!actual) return;
      setErrorNavegacion(null);
      if (resolucion === 'seguir') {
        setPendiente(null);
        return;
      }
      if (resolucion === 'descartar') {
        descartar();
        setPendiente(null);
        actual.continuar();
        return;
      }

      const resultado = await guardarRef.current?.();
      if (!resultado?.ok) {
        setErrorNavegacion(
          resultado?.mensaje ?? 'No se pudo guardar la ficha. Los cambios siguen disponibles.',
        );
        return;
      }
      setPendiente(null);
      actual.continuar();
    },
    [descartar, pendiente],
  );

  const value = useMemo<FichaContextValue>(
    () => ({
      casoId,
      baseline: datos.baseline,
      valores: datos.valores,
      errores,
      dirty,
      puedeGuardarDesdeGuardia,
      errorNavegacion,
      hayNavegacionPendiente: pendiente !== null,
      setValores,
      inicializar,
      confirmarGuardado,
      actualizarBaseline,
      descartar,
      registrarGuardar,
      solicitarNavegacion,
      resolverNavegacion,
    }),
    [
      casoId,
      datos,
      errores,
      dirty,
      puedeGuardarDesdeGuardia,
      errorNavegacion,
      pendiente,
      setValores,
      inicializar,
      confirmarGuardado,
      actualizarBaseline,
      descartar,
      registrarGuardar,
      solicitarNavegacion,
      resolverNavegacion,
    ],
  );

  return <ContextoFicha.Provider value={value}>{children}</ContextoFicha.Provider>;
}

export function useFichaContext(): FichaContextValue {
  const contexto = useContext(ContextoFicha);
  if (contexto === null) throw new Error('FichaContextProvider es obligatorio para usar la ficha.');
  return contexto;
}

export function useFichaContextOpcional(): FichaContextValue | null {
  return useContext(ContextoFicha);
}
