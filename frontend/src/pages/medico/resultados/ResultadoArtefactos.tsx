import { useEffect, useRef, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { ResultadoControles } from './ResultadoControles';
import { ResultadoAmpliado } from './ResultadoAmpliado';
import { ResultadoLienzoArtefacto } from './ResultadoLienzoArtefacto';
import { cajaEnImagen, urlDe, type TipoArtefacto } from './resultadoArtefactosTipos';

interface ResultadoArtefactosProps {
  inferencia: Inferencia;
  imagen?: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
  /** Todos los nódulos, para dibujar las cajas reales del modelo. */
  nodulos?: NoduloInferencia[];
  indiceSeleccionado?: number | null;
  onSeleccionarIndice?: (indice: number) => void;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
}

/**
 * Visor de recursos de una inferencia.
 *
 * El selector controla las representaciones verificadas y el reintento respeta
 * el origen del recurso. No genera artefactos ni registra URLs firmadas.
 */
export function ResultadoArtefactos({
  inferencia,
  imagen,
  nodulo,
  nodulos,
  indiceSeleccionado,
  onSeleccionarIndice,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadoArtefactosProps) {
  const [tipo, setTipo] = useState<TipoArtefacto>('original');
  const [mostrarAnotaciones, setMostrarAnotaciones] = useState(true);
  const [estado, setEstado] = useState<'cargando' | 'disponible' | 'no_disponible'>(
    imagen?.url ? 'cargando' : 'no_disponible',
  );
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [actualizando, setActualizando] = useState(false);
  const [ampliado, setAmpliado] = useState(false);
  const [errorAmpliado, setErrorAmpliado] = useState(false);
  const [mensajeVista, setMensajeVista] = useState<string | null>(null);
  const identidadImagen = imagen?.id ?? null;
  const cargaIdentidad = `${inferencia.id}:${identidadImagen}:${tipo}:${intento}:${urlDe(tipo, imagen, nodulo)}`;
  const cargaIdentidadActual = useRef(cargaIdentidad);
  cargaIdentidadActual.current = cargaIdentidad;

  const url = urlDe(tipo, imagen, nodulo);
  const esHallazgos = tipo === 'hallazgos';
  const todos = nodulos ?? (nodulo ? [nodulo] : []);
  const ancho = inferencia.ancho ?? 0;
  const alto = inferencia.alto ?? 0;
  const dimensionesConocidas =
    Number.isFinite(ancho) &&
    ancho > 0 &&
    Number.isFinite(alto) &&
    alto > 0 &&
    typeof imagen?.ancho === 'number' &&
    Number.isFinite(imagen.ancho) &&
    imagen.ancho > 0 &&
    typeof imagen.alto === 'number' &&
    Number.isFinite(imagen.alto) &&
    imagen.alto > 0;
  const geometriaCompatible =
    dimensionesConocidas && ancho === imagen?.ancho && alto === imagen?.alto;
  const hayCajas = geometriaCompatible && todos.some((item) => cajaEnImagen(item, ancho, alto));
  const contextoAnterior = useRef({ inferenciaId: inferencia.id, imagenId: identidadImagen });

  useEffect(() => {
    const cambioDeImagenOInferencia =
      contextoAnterior.current.inferenciaId !== inferencia.id ||
      contextoAnterior.current.imagenId !== identidadImagen;
    contextoAnterior.current = { inferenciaId: inferencia.id, imagenId: identidadImagen };
    if (cambioDeImagenOInferencia) {
      setTipo('original');
      setMensajeVista(null);
    } else if (tipo !== 'original' && !(url && (tipo !== 'hallazgos' || hayCajas))) {
      setTipo('original');
      setMensajeVista(
        'Esta representación no está disponible para el nódulo seleccionado. Se muestra la imagen original.',
      );
    }
  }, [inferencia.id, identidadImagen, nodulo?.indice, hayCajas, tipo, url]);

  useEffect(() => {
    setError(false);
    setErrorAmpliado(false);
    setIntento(0);
    setEstado(url ? 'cargando' : 'no_disponible');
  }, [tipo, url, inferencia.id, identidadImagen]);

  const reintentar = async () => {
    if (!url || actualizando) return;
    setActualizando(true);
    setError(false);
    setEstado('cargando');
    setIntento((valor) => valor + 1);
    const refrescar =
      tipo === 'original' || tipo === 'hallazgos'
        ? (onRefrescarImagenes ?? onRefrescar)
        : onRefrescar;
    try {
      await refrescar();
    } catch {
      setError(true);
      setEstado('no_disponible');
    } finally {
      setActualizando(false);
    }
  };

  return (
    <div className="resultado-visor-superficie">
      <ResultadoControles
        tipo={tipo}
        onCambiar={(siguiente) => {
          setTipo(siguiente);
          setMensajeVista(null);
        }}
        mostrarAnotaciones={mostrarAnotaciones}
        onAlternarAnotaciones={() => setMostrarAnotaciones((valor) => !valor)}
        hayCajas={hayCajas}
        imagen={imagen}
        nodulo={nodulo}
        mensajeVista={mensajeVista}
      />
      <ResultadoLienzoArtefacto
        tipo={tipo}
        url={url}
        error={error}
        intento={intento}
        estado={estado}
        actualizando={actualizando}
        ancho={ancho}
        alto={alto}
        nodulos={todos}
        indiceSeleccionado={indiceSeleccionado}
        onSeleccionarIndice={onSeleccionarIndice}
        mostrarAnotaciones={mostrarAnotaciones}
        hayCajas={hayCajas}
        onLoad={() => {
          if (cargaIdentidadActual.current === cargaIdentidad) setEstado('disponible');
        }}
        onError={() => {
          if (cargaIdentidadActual.current !== cargaIdentidad) return;
          setError(true);
          setEstado('no_disponible');
        }}
        onReintentar={() => void reintentar()}
        onAmpliar={() => {
          setErrorAmpliado(false);
          setAmpliado(true);
        }}
      />
      {url ? (
        <ResultadoAmpliado
          abierto={ampliado}
          onOpenChange={setAmpliado}
          tipo={tipo}
          indiceNodulo={nodulo?.indice}
          ancho={ancho}
          alto={alto}
          url={url}
          error={errorAmpliado}
          anotaciones={
            esHallazgos && hayCajas
              ? { ancho, alto, nodulos: todos, indiceSeleccionado, mostrar: mostrarAnotaciones }
              : undefined
          }
          onError={() => setErrorAmpliado(true)}
        />
      ) : null}
    </div>
  );
}
