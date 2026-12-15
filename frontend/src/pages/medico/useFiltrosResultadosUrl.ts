import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export const ORDENES_RESULTADOS = ['creado_en', 'resultado', 'revisada', 'paciente'] as const;
export type OrdenResultados = (typeof ORDENES_RESULTADOS)[number];

function esOrden(valor: string | null): valor is OrdenResultados {
  return ORDENES_RESULTADOS.includes(valor as OrdenResultados);
}

/** Mantiene filtros, orden y posición de Resultados en la URL al volver desde un caso. */
export function useFiltrosResultadosUrl() {
  const [parametros, setParametros] = useSearchParams();
  const [pacienteId, setPacienteId] = useState(() => parametros.get('paciente') ?? '');
  const [pacienteCodigo, setPacienteCodigo] = useState(
    () => parametros.get('pacienteCodigo') ?? '',
  );
  const [desde, setDesde] = useState(() => parametros.get('desde') ?? '');
  const [hasta, setHasta] = useState(() => parametros.get('hasta') ?? '');
  const [periodo, setPeriodo] = useState(
    () => parametros.get('periodo') ?? (desde || hasta ? 'personalizado' : 'todas'),
  );
  const [clase, setClase] = useState(() => parametros.get('clase') ?? '');
  const [revision, setRevision] = useState<'pendiente' | 'revisada' | ''>(() => {
    const valor = parametros.get('revision');
    return valor === 'pendiente' || valor === 'revisada' ? valor : '';
  });
  const [orden, setOrden] = useState<OrdenResultados>(() =>
    esOrden(parametros.get('orden')) ? (parametros.get('orden') as OrdenResultados) : 'creado_en',
  );
  const [direccion, setDireccion] = useState<'asc' | 'desc'>(() =>
    parametros.get('direccion') === 'asc' ? 'asc' : 'desc',
  );
  const [desplazamiento, setDesplazamiento] = useState(() =>
    Math.max(0, Number(parametros.get('desplazamiento')) || 0),
  );

  useEffect(() => {
    const siguientes = new URLSearchParams();
    const q = parametros.get('q');
    if (q) siguientes.set('q', q);
    if (pacienteId) siguientes.set('paciente', pacienteId);
    if (pacienteCodigo) siguientes.set('pacienteCodigo', pacienteCodigo);
    if (periodo !== 'todas') siguientes.set('periodo', periodo);
    if (desde) siguientes.set('desde', desde);
    if (hasta) siguientes.set('hasta', hasta);
    if (clase) siguientes.set('clase', clase);
    if (revision) siguientes.set('revision', revision);
    if (desplazamiento) siguientes.set('desplazamiento', String(desplazamiento));
    if (orden !== 'creado_en') siguientes.set('orden', orden);
    if (direccion !== 'desc') siguientes.set('direccion', direccion);
    if (siguientes.toString() !== parametros.toString())
      setParametros(siguientes, { replace: true });
  }, [
    parametros,
    setParametros,
    pacienteId,
    pacienteCodigo,
    periodo,
    desde,
    hasta,
    clase,
    revision,
    desplazamiento,
    orden,
    direccion,
  ]);

  return {
    pacienteId,
    setPacienteId,
    pacienteCodigo,
    setPacienteCodigo,
    desde,
    setDesde,
    hasta,
    setHasta,
    periodo,
    setPeriodo,
    clase,
    setClase,
    revision,
    setRevision,
    orden,
    setOrden,
    direccion,
    setDireccion,
    desplazamiento,
    setDesplazamiento,
  };
}
