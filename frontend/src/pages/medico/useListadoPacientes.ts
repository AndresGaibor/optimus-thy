import { useCallback, useEffect, useRef, useState } from 'react';
import { listarPacientes, type Paciente } from '../../api/pacientes';

/** Filas por página; se conserva el límite real de la consulta. */
export const LIMITE_POR_PAGINA = 20;
const ERROR_LISTADO = 'No se pudieron cargar los pacientes.';

/**
 * Listado de pacientes con búsqueda diferida, filtros y paginación del servidor.
 *
 * Cada consulta lleva un identificador: una respuesta vieja nunca sustituye a la actual.
 */
export function useListadoPacientes() {
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [incluirArchivados, setIncluirArchivados] = useState(false);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const solicitud = useRef(0);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setQ(busqueda.trim());
      setDesplazamiento(0);
    }, 300);
    return () => clearTimeout(temporizador);
  }, [busqueda]);

  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    try {
      const resultado = await listarPacientes({
        limite: LIMITE_POR_PAGINA,
        desplazamiento,
        incluir_archivados: incluirArchivados,
        ...(q === '' ? {} : { q }),
      });
      if (actual !== solicitud.current) return;
      if (!resultado.ok) {
        setPacientes([]);
        setTotal(0);
        setError(ERROR_LISTADO);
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
  }, [desplazamiento, incluirArchivados, q]);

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

  const cambiarIncluirArchivados = useCallback((incluir: boolean) => {
    setIncluirArchivados(incluir);
    setDesplazamiento(0);
  }, []);

  const limpiarBusqueda = useCallback(() => {
    setBusqueda('');
    setQ('');
    setDesplazamiento(0);
  }, []);

  const limpiarFiltros = useCallback(() => {
    setBusqueda('');
    setQ('');
    setIncluirArchivados(false);
    setDesplazamiento(0);
  }, []);

  const alCrear = useCallback(
    (avisar: (texto: string) => void) => {
      avisar('Paciente creado correctamente.');
      if (desplazamiento !== 0) setDesplazamiento(0);
      else recargar();
    },
    [desplazamiento, recargar],
  );

  return {
    busqueda,
    setBusqueda,
    q,
    pacientes,
    total,
    cargando,
    error,
    desplazamiento,
    setDesplazamiento,
    incluirArchivados,
    cambiarIncluirArchivados,
    limpiarBusqueda,
    limpiarFiltros,
    recargar,
    alCrear,
    limite: LIMITE_POR_PAGINA,
  };
}
