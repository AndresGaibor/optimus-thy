import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export const LIMITE_POR_PAGINA = 20;
export const ERROR_LISTADO = 'No se pudieron cargar los pacientes.';
export type OrdenPacientes = 'codigo' | 'creado_en';
export type DireccionPacientes = 'asc' | 'desc';

function paginaValida(valor: string | null): number {
  const pagina = Number(valor);
  return valor && /^[1-9]\d*$/.test(valor) && Number.isSafeInteger(pagina) ? pagina : 1;
}

function parametrosValidados(params: URLSearchParams): URLSearchParams {
  const validos = new URLSearchParams(params);
  const q = (params.get('q') ?? '').trim();
  if (q) validos.set('q', q);
  else validos.delete('q');
  if (params.has('pagina')) validos.set('pagina', String(paginaValida(params.get('pagina'))));
  else validos.delete('pagina');
  const orden = params.get('orden');
  if (orden === 'codigo' || orden === 'creado_en') validos.set('orden', orden);
  else validos.delete('orden');
  const direccion = params.get('direccion');
  if (direccion === 'asc' || direccion === 'desc') validos.set('direccion', direccion);
  else validos.delete('direccion');
  if (params.get('incluir_archivados') === 'true') validos.set('incluir_archivados', 'true');
  else validos.delete('incluir_archivados');
  return validos;
}

/** Filtros, orden y página del listado; viven en la URL y descartan valores inválidos. */
export function useFiltrosListadoPacientes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const cadenaUrl = searchParams.toString();
  const q = (searchParams.get('q') ?? '').trim();
  const pagina = paginaValida(searchParams.get('pagina'));
  const desplazamiento = (pagina - 1) * LIMITE_POR_PAGINA;
  const orden: OrdenPacientes = searchParams.get('orden') === 'creado_en' ? 'creado_en' : 'codigo';
  const direccion: DireccionPacientes = searchParams.get('direccion') === 'desc' ? 'desc' : 'asc';
  const incluirArchivados = searchParams.get('incluir_archivados') === 'true';
  const [busqueda, setBusqueda] = useState(q);
  const actualizarUrl = useCallback(
    (cambiar: (params: URLSearchParams) => void, replace = false) => {
      setSearchParams(
        (actuales) => {
          const siguientes = parametrosValidados(actuales);
          cambiar(siguientes);
          return siguientes;
        },
        { replace },
      );
    },
    [setSearchParams],
  );
  useEffect(() => {
    const validos = parametrosValidados(searchParams);
    if (validos.toString() !== cadenaUrl) setSearchParams(validos, { replace: true });
  }, [cadenaUrl, searchParams, setSearchParams]);
  useEffect(() => setBusqueda(q), [q]);
  useEffect(() => {
    const temporizador = setTimeout(() => {
      const valor = busqueda.trim();
      if (valor !== q)
        actualizarUrl((params) => {
          if (valor) params.set('q', valor);
          else params.delete('q');
          params.delete('pagina');
        }, true);
    }, 300);
    return () => clearTimeout(temporizador);
  }, [actualizarUrl, busqueda, q]);
  const setDesplazamiento = useCallback(
    (valor: number) => {
      const paginaSiguiente = Math.floor(Math.max(0, valor) / LIMITE_POR_PAGINA) + 1;
      actualizarUrl((params) =>
        paginaSiguiente > 1
          ? params.set('pagina', String(paginaSiguiente))
          : params.delete('pagina'),
      );
    },
    [actualizarUrl],
  );
  const cambiarOrden = useCallback(
    (campo: OrdenPacientes) =>
      actualizarUrl((params) => {
        const actual = params.get('orden') === 'creado_en' ? 'creado_en' : 'codigo';
        const direccionActual = params.get('direccion') === 'desc' ? 'desc' : 'asc';
        params.set('orden', campo);
        params.set('direccion', actual === campo && direccionActual === 'asc' ? 'desc' : 'asc');
        params.delete('pagina');
      }),
    [actualizarUrl],
  );
  const cambiarIncluirArchivados = useCallback(
    (incluir: boolean) =>
      actualizarUrl((params) => {
        if (incluir) params.set('incluir_archivados', 'true');
        else params.delete('incluir_archivados');
        params.delete('pagina');
      }),
    [actualizarUrl],
  );
  const limpiarBusqueda = useCallback(() => {
    setBusqueda('');
    actualizarUrl((params) => {
      params.delete('q');
      params.delete('pagina');
    });
  }, [actualizarUrl]);
  const limpiarFiltros = useCallback(() => {
    setBusqueda('');
    actualizarUrl((params) => {
      params.delete('q');
      params.delete('pagina');
      params.delete('incluir_archivados');
    });
  }, [actualizarUrl]);

  return {
    q,
    desplazamiento,
    orden,
    direccion,
    incluirArchivados,
    busqueda,
    setBusqueda,
    actualizarUrl,
    setDesplazamiento,
    cambiarOrden,
    cambiarIncluirArchivados,
    limpiarBusqueda,
    limpiarFiltros,
  };
}
