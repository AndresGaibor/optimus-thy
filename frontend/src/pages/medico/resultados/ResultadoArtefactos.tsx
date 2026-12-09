import { Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button, Spinner } from '../../../design-system';
import { Anotaciones } from './ResultadoAnotaciones';
import { ResultadoControles } from './ResultadoControles';
import { ResultadoAmpliado } from './ResultadoAmpliado';
import { ETIQUETAS, cajaEnImagen, urlDe, type TipoArtefacto } from './resultadoArtefactosTipos';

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
 * Las vistas primarias son Original y Con hallazgos; máscara, contorno y
 * superposición viven en Opciones avanzadas. El reintento de Original refresca
 * solo las imágenes del caso; el resto, solo los resultados. No genera
 * artefactos nuevos ni registra las URLs firmadas.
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

  const url = urlDe(tipo, imagen, nodulo);
  const esHallazgos = tipo === 'hallazgos';
  const todos = nodulos ?? (nodulo ? [nodulo] : []);
  const ancho = inferencia.ancho ?? imagen?.ancho ?? 0;
  const alto = inferencia.alto ?? imagen?.alto ?? 0;
  const geometriaCompatible =
    !imagen ||
    !(imagen.ancho > 0 && imagen.alto > 0) ||
    (ancho === imagen.ancho && alto === imagen.alto);
  const hayCajas = geometriaCompatible && todos.some((item) => cajaEnImagen(item, ancho, alto));

  useEffect(() => {
    setTipo((actual) =>
      urlDe(actual, imagen, nodulo) && (actual !== 'hallazgos' || hayCajas) ? actual : 'original',
    );
  }, [inferencia.id, nodulo?.indice, imagen, nodulo, hayCajas]);

  useEffect(() => {
    setError(false);
    setErrorAmpliado(false);
    setIntento(0);
    setEstado(url ? 'cargando' : 'no_disponible');
  }, [tipo, url, inferencia.id]);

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
        onCambiar={setTipo}
        mostrarAnotaciones={mostrarAnotaciones}
        onAlternarAnotaciones={() => setMostrarAnotaciones((valor) => !valor)}
        hayCajas={hayCajas}
        imagen={imagen}
        nodulo={nodulo}
      />
      <div className="resultado-lienzo visor-clinical">
        {estado === 'cargando' && !error ? (
          <div className="resultado-lienzo-estado">
            <Spinner size="lg" label={`Cargando ${ETIQUETAS[tipo].toLowerCase()}`} />
          </div>
        ) : null}
        {url && !error ? (
          esHallazgos && hayCajas ? (
            <Anotaciones
              key={`hallazgos-${url}-${intento}`}
              ancho={ancho}
              alto={alto}
              nodulos={todos}
              indiceSeleccionado={indiceSeleccionado}
              onSeleccionarIndice={onSeleccionarIndice}
              mostrar={mostrarAnotaciones}
              url={url}
              onLoad={() => setEstado('disponible')}
              onError={() => {
                setError(true);
                setEstado('no_disponible');
              }}
            />
          ) : (
            <img
              key={`${tipo}-${url}-${intento}`}
              src={url}
              alt={`Recurso ${ETIQUETAS[tipo].toLowerCase()} de la inferencia`}
              className="resultado-lienzo-imagen"
              draggable={false}
              onLoad={() => setEstado('disponible')}
              onError={() => {
                setError(true);
                setEstado('no_disponible');
              }}
            />
          )
        ) : null}
        {!url ? (
          <p className="resultado-lienzo-estado resultado-lienzo-texto-muted text-sm">
            No disponible para esta inferencia.
          </p>
        ) : null}
        {error ? (
          <div className="resultado-lienzo-estado flex flex-col items-center gap-2">
            <p className="text-sm font-medium">No se pudo cargar la imagen. Inténtalo de nuevo.</p>
            <Button
              variant="outline"
              size="sm"
              loading={actualizando}
              onClick={() => void reintentar()}
            >
              Reintentar
            </Button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3">
        <p className="text-caption text-muted-foreground">
          {esHallazgos && mostrarAnotaciones && hayCajas
            ? 'Cajas del modelo sobre la imagen original; no es una localización clínica validada.'
            : todos.length > 0 && !hayCajas
              ? 'No hay geometría verificable para dibujar hallazgos sobre el original.'
              : 'Las representaciones derivadas conservan la evidencia original.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!url || error || estado !== 'disponible'}
          onClick={() => {
            setErrorAmpliado(false);
            setAmpliado(true);
          }}
        >
          <Maximize2 aria-hidden="true" />
          Ampliar imagen
        </Button>
      </div>
      {url ? (
        <ResultadoAmpliado
          abierto={ampliado}
          onOpenChange={setAmpliado}
          tipo={tipo}
          indiceNodulo={nodulo?.indice}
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
