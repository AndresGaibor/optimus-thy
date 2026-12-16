import { Maximize2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button } from '../../../design-system';
import { ResultadoControles } from './ResultadoControles';
import { ResultadoAmpliado } from './ResultadoAmpliado';
import { ResultadoLienzoArtefacto } from './ResultadoLienzoArtefacto';
import { cajaEnImagen, urlDe, type TipoArtefacto } from './resultadoArtefactosTipos';
import { disponibilidadDeVistas, MOTIVO_TRANSICION, vistaPorDefecto } from './resultadoVistas';
import { useCargaRecurso } from './useCargaRecurso';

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
 * Cuándo usarlo: cuando existe un resultado verificado para la ecografía elegida.
 * Cuándo no usarlo: sin imagen o fuera del contexto del caso verificado.
 * Anatomía: barra con vista y Ampliar visor, lienzo proporcional y pie contextual.
 * Accesibilidad: conserva teclado, foco y anuncia solo transiciones relevantes.
 * Responsive: barra y lienzo se ajustan al ancho disponible sin desbordar.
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
  const identidadImagen = imagen?.id ?? null;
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
    typeof imagen?.alto === 'number' &&
    Number.isFinite(imagen.alto) &&
    imagen.alto > 0;
  const geometriaCompatible =
    dimensionesConocidas && ancho === imagen?.ancho && alto === imagen?.alto;
  const hayCajas = geometriaCompatible && todos.some((item) => cajaEnImagen(item, ancho, alto));
  const { disponibles, motivos } = disponibilidadDeVistas(imagen, nodulo, hayCajas);
  const disponible = (clave: TipoArtefacto) => motivos[clave] === undefined;
  const vistaInicial = vistaPorDefecto(disponibles);
  const [tipo, setTipo] = useState<TipoArtefacto>(vistaInicial);
  const [mostrarAnotaciones, setMostrarAnotaciones] = useState(true);
  const [ampliado, setAmpliado] = useState(false);
  const [errorAmpliado, setErrorAmpliado] = useState(false);
  const [mensajeVista, setMensajeVista] = useState<string | null>(null);

  const url = urlDe(tipo, imagen, nodulo);
  const esHallazgos = tipo === 'hallazgos';
  const contextoAnterior = useRef({ inferenciaId: inferencia.id, imagenId: identidadImagen });

  const carga = useCargaRecurso({
    url,
    contexto: `${inferencia.id}:${identidadImagen}:${tipo}:${url ?? ''}`,
    refrescar: async () => {
      const refrescar =
        tipo === 'original' || tipo === 'hallazgos'
          ? (onRefrescarImagenes ?? onRefrescar)
          : onRefrescar;
      await refrescar();
    },
  });

  useEffect(() => {
    const cambioDeImagenOInferencia =
      contextoAnterior.current.inferenciaId !== inferencia.id ||
      contextoAnterior.current.imagenId !== identidadImagen;
    contextoAnterior.current = { inferenciaId: inferencia.id, imagenId: identidadImagen };
    if (cambioDeImagenOInferencia) {
      setTipo(vistaInicial);
      setMensajeVista(null);
      return;
    }
    if (tipo !== 'original' && !disponible(tipo)) {
      if (disponibles.includes('original')) {
        setTipo('original');
        setMensajeVista(MOTIVO_TRANSICION);
      } else {
        setMensajeVista(null);
      }
    }
    // `disponible` se deriva de motivos, url y hayCajas; las identidades cubren el contexto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inferencia.id, identidadImagen, nodulo?.indice, hayCajas, tipo, url, vistaInicial]);

  useEffect(() => {
    setErrorAmpliado(false);
  }, [url, inferencia.id, identidadImagen]);

  return (
    <div className="resultado-visor-superficie">
      <div className="resultado-visor-barra">
        <ResultadoControles
          tipo={tipo}
          onCambiar={(siguiente) => {
            if (!disponible(siguiente)) return;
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
        <Button
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={!url || carga.error || carga.estado !== 'disponible'}
          onClick={() => {
            setErrorAmpliado(false);
            setAmpliado(true);
          }}
        >
          <Maximize2 aria-hidden="true" />
          Ampliar visor
        </Button>
      </div>
      <ResultadoLienzoArtefacto
        tipo={tipo}
        url={url}
        error={carga.error}
        intento={carga.intento}
        estado={carga.estado}
        actualizando={carga.actualizando}
        motivoError={carga.motivoError}
        ancho={ancho}
        alto={alto}
        nodulo={nodulo}
        nodulos={todos}
        indiceSeleccionado={indiceSeleccionado}
        onSeleccionarIndice={onSeleccionarIndice}
        mostrarAnotaciones={mostrarAnotaciones}
        hayCajas={hayCajas}
        onLoad={carga.manejarCarga}
        onError={() => {
          if (url) carga.manejarError(url);
        }}
        onReintentar={() => void carga.reintentar()}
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
          motivoError={carga.motivoError}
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
