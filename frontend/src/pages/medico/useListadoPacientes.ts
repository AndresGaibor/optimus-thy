import { useCallback, useEffect, useRef, useState } from 'react';
import { listarPacientes, type Paciente } from '../../api/pacientes';
import {
  ERROR_LISTADO,
  LIMITE_POR_PAGINA,
  useFiltrosListadoPacientes,
} from './useFiltrosListadoPacientes';

export {
  LIMITE_POR_PAGINA,
  type DireccionPacientes,
  type OrdenPacientes,
} from './useFiltrosListadoPacientes';

/** Listado paginado; filtros en URL, búsqueda diferida y respuestas viejas descartadas. */
export function useListadoPacientes() {
  const filtros = useFiltrosListadoPacientes();
  const {
    q,
    desplazamiento,
    orden,
    direccion,
    incluirArchivados,
    actualizarUrl,
    setDesplazamiento,
  } = filtros;
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const solicitud = useRef(0);
  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    try {
      const resultado = await listarPacientes({
        limite: LIMITE_POR_PAGINA,
        desplazamiento,
        incluir_archivados: incluirArchivados,
        orden,
        direccion,
        ...(q ? { q } : {}),
      });
      if (actual !== solicitud.current) return;
      if (!resultado.ok) {
        setPacientes([]);
        setTotal(0);
        setError(ERROR_LISTADO);
        return;
      }
      if (
        !resultado.data.items.length &&
        resultado.data.total > 0 &&
        desplazamiento >= resultado.data.total
      ) {
        const ultima = Math.ceil(resultado.data.total / LIMITE_POR_PAGINA);
        actualizarUrl(
          (params) => (ultima > 1 ? params.set('pagina', String(ultima)) : params.delete('pagina')),
          true,
        );
        return;
      }
      setPacientes(resultado.data.items);
      setTotal(resultado.data.total);
    } catch {
      if (actual !== solicitud.current) return;
      setPacientes([]);
      setTotal(0);
      setError(ERROR_LISTADO);
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [actualizarUrl, desplazamiento, incluirArchivados, orden, direccion, q]);
  useEffect(() => {
    void cargar();
  }, [cargar, revision]);
  useEffect(
    () => () => {
      solicitud.current += 1;
    },
    [],
  );
  const recargar = useCallback(() => setRevision((valor) => valor + 1), []);
  const alCrear = useCallback(
    (avisar: (texto: string) => void, paciente?: Paciente) => {
      avisar(paciente ? `Paciente creado: ${paciente.codigo}` : 'Paciente creado correctamente.');
      if (desplazamiento > 0) setDesplazamiento(0);
      else recargar();
    },
    [desplazamiento, setDesplazamiento, recargar],
  );

  return {
    busqueda: filtros.busqueda,
    setBusqueda: filtros.setBusqueda,
    q,
    pacientes,
    total,
    cargando,
    error,
    desplazamiento,
    setDesplazamiento,
    incluirArchivados,
    cambiarIncluirArchivados: filtros.cambiarIncluirArchivados,
    orden,
    direccion,
    cambiarOrden: filtros.cambiarOrden,
    limpiarBusqueda: filtros.limpiarBusqueda,
    limpiarFiltros: filtros.limpiarFiltros,
    recargar,
    alCrear,
    limite: LIMITE_POR_PAGINA,
  };
}
