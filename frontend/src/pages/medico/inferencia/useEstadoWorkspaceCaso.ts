import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import type { EstadoSeguimiento } from '../seguimientoTipos';
import { contextoDelResultado, type IntentoAnalisis } from './contextoDelResultado';
import { noduloSeleccionado } from './seleccionNodulo';

interface EntradaEstadoWorkspace {
  imagenes: ImagenCaso[];
  resultados: Inferencia[];
  trabajoImagenId: string | null;
  trabajoInferenciaId: string | null;
  estadoTrabajo: EstadoSeguimiento;
  preparando: boolean;
}

export function useEstadoWorkspaceCaso(entrada: EntradaEstadoWorkspace) {
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [historialId, setHistorialId] = useState<string | null>(null);
  const [ultimoIntento, setUltimoIntento] = useState<IntentoAnalisis | null>(null);
  const [seleccionNodulo, setSeleccionNodulo] = useState<{
    inferencia: string;
    indice: number;
  } | null>(null);
  const unicaId = entrada.imagenes.length === 1 ? entrada.imagenes[0]!.id : null;
  useEffect(() => {
    if (
      seleccionadaId !== null &&
      !entrada.imagenes.some((imagen) => imagen.id === seleccionadaId)
    ) {
      setSeleccionadaId(null);
      setHistorialId(null);
      setSeleccionNodulo(null);
    }
  }, [entrada.imagenes, seleccionadaId]);
  useEffect(() => {
    if (unicaId !== null) setSeleccionadaId((actual) => actual ?? unicaId);
  }, [unicaId]);

  const seleccionada = entrada.imagenes.find((imagen) => imagen.id === seleccionadaId) ?? null;
  const trabajoImagen =
    entrada.imagenes.find((imagen) => imagen.id === entrada.trabajoImagenId) ?? null;
  const historial =
    seleccionadaId === null
      ? []
      : entrada.resultados.filter((fila) => fila.imagen_id === seleccionadaId);
  const resultado =
    historial.find((fila) => fila.id === historialId) ??
    historial.find((fila) => fila.id === entrada.trabajoInferenciaId) ??
    historial[0] ??
    null;
  const trabajoDeSeleccion = seleccionadaId !== null && entrada.trabajoImagenId === seleccionadaId;
  const estadoSeleccion = trabajoDeSeleccion ? entrada.estadoTrabajo : null;
  const { resultadoPrevio, resultadoVerificado, contextoResultado } = contextoDelResultado({
    resultado,
    historial,
    ultimoIntento,
    seleccionadaId,
    estadoSeleccion,
    preparando: entrada.preparando,
    trabajoInferenciaId:
      trabajoDeSeleccion && entrada.estadoTrabajo === 'completado'
        ? entrada.trabajoInferenciaId
        : null,
  });
  const nodulo = noduloSeleccionado(resultado, seleccionNodulo);
  const seleccionarNodulo = (indice: number) => {
    if (resultado) setSeleccionNodulo({ inferencia: resultado.id, indice });
  };
  const seleccionarImagen = (id: string | null) => {
    setSeleccionadaId(id);
    setHistorialId(null);
    setSeleccionNodulo(null);
  };
  return {
    seleccionadaId,
    setSeleccionadaId,
    seleccionarImagen,
    historialId,
    setHistorialId,
    ultimoIntento,
    setUltimoIntento,
    seleccionada,
    trabajoImagen,
    historial,
    resultado,
    nodulo,
    seleccionarNodulo,
    trabajoDeSeleccion,
    estadoSeleccion,
    resultadoPrevio,
    resultadoVerificado,
    contextoResultado,
  };
}
