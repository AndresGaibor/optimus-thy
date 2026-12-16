import { useEffect, useState } from 'react';
import { useVistaEcografia } from '../visor/useVistaEcografia';
import { ResultadoAmpliado } from './ResultadoAmpliado';
import { ResultadoComparacion } from './ResultadoComparacion';
import { ResultadoControles } from './ResultadoControles';
import { ResultadoHerramientas } from './ResultadoHerramientas';
import { ResultadoLienzoArtefacto } from './ResultadoLienzoArtefacto';
import { geometriaDeArtefactos } from './resultadoArtefactosGeometria';
import {
  urlDe,
  type ResultadoArtefactosProps,
  type TipoArtefacto,
} from './resultadoArtefactosTipos';
import {
  disponibilidadDeVistas,
  manejarNavegacionTeclado,
  vistaPorDefecto,
} from './resultadoVistas';
import { useCargasArtefactos } from './useCargasArtefactos';
import { useTransicionVistaArtefactos } from './useTransicionVistaArtefactos';

/**
 * Visor de recursos de una inferencia.
 *
 * Cuándo usarlo: cuando existe un resultado verificado para la ecografía elegida.
 * Cuándo no usarlo: sin imagen o fuera del contexto del caso verificado.
 * Anatomía: barra con vistas disponibles, zoom, comparación y ampliación; lienzo proporcional
 * con anotaciones verificadas y pie contextual.
 * Accesibilidad: controles nativos con nombre, foco visible, transiciones anunciadas y arrastre
 * que ignora controles interactivos.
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
  identificacionEcografia,
  onNavegarImagen,
}: ResultadoArtefactosProps) {
  const identidadImagen = imagen?.id ?? null;
  const todos = nodulos ?? (nodulo ? [nodulo] : []);
  const { ancho, alto, hayCajas } = geometriaDeArtefactos(inferencia, imagen, todos);
  const { disponibles, motivos } = disponibilidadDeVistas(imagen, nodulo, hayCajas);
  const disponible = (clave: TipoArtefacto) => motivos[clave] === undefined;
  const vistaInicial = vistaPorDefecto(disponibles);
  const [tipo, setTipo] = useState<TipoArtefacto>(vistaInicial);
  const [mostrarAnotaciones, setMostrarAnotaciones] = useState(true);
  const [ampliado, setAmpliado] = useState(false);
  const [errorAmpliado, setErrorAmpliado] = useState(false);
  const [mensajeVista, setMensajeVista] = useState<string | null>(null);
  const [opacidad, setOpacidad] = useState(1);
  const [comparando, setComparando] = useState(false);
  const vista = useVistaEcografia(`${inferencia.id}:${identidadImagen ?? ''}`);

  const url = urlDe(tipo, imagen, nodulo);
  const urlOriginal = urlDe('original', imagen, null);
  const urlSuperposicion = urlDe('superposicion', imagen, nodulo);
  const puedeComparar = disponibles.includes('original') && disponibles.includes('superposicion');
  const esHallazgos = tipo === 'hallazgos';
  const { carga, cargaOriginal, cargaSuperposicion } = useCargasArtefactos({
    inferenciaId: inferencia.id,
    identidadImagen,
    tipo,
    url,
    urlOriginal,
    urlSuperposicion,
    comparando,
    onRefrescar,
    onRefrescarImagenes,
  });

  const limites = {
    x: (ancho * (vista.zoom - 1)) / 2,
    y: (alto * (vista.zoom - 1)) / 2,
  };

  useTransicionVistaArtefactos({
    inferenciaId: inferencia.id,
    identidadImagen,
    noduloIndice: nodulo?.indice ?? null,
    hayCajas,
    tipo,
    url,
    vistaInicial,
    disponibles,
    motivos,
    setTipo,
    setMensajeVista,
    setComparando,
    setOpacidad,
  });

  useEffect(() => {
    setErrorAmpliado(false);
  }, [url, inferencia.id, identidadImagen]);

  useEffect(() => {
    if (!puedeComparar) setComparando(false);
  }, [puedeComparar]);

  const ampliable = Boolean(url) && !carga.error && carga.estado === 'disponible' && !comparando;

  return (
    <div
      className="resultado-visor-superficie"
      tabIndex={onNavegarImagen ? 0 : undefined}
      aria-label={
        onNavegarImagen
          ? 'Visor de resultados; usa las flechas izquierda y derecha para cambiar de ecografía'
          : undefined
      }
      onKeyDown={(evento) => manejarNavegacionTeclado(evento, onNavegarImagen)}
    >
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
          opacidadSuperposicion={opacidad}
          onCambiarOpacidadSuperposicion={setOpacidad}
        />
        <ResultadoHerramientas
          zoom={vista.zoom}
          restablecido={vista.restablecido}
          ampliable={ampliable}
          comparando={comparando}
          puedeComparar={puedeComparar}
          identificacionEcografia={identificacionEcografia}
          onAlejar={() => vista.alejar(limites)}
          onAcercar={() => vista.acercar(limites)}
          onRestablecer={() => vista.restablecer()}
          onAmpliar={() => {
            setErrorAmpliado(false);
            setAmpliado(true);
          }}
          onAlternarComparar={() => setComparando((valor) => !valor)}
        />
      </div>

      {comparando ? (
        <ResultadoComparacion
          ancho={ancho}
          alto={alto}
          nodulo={nodulo}
          vista={vista}
          urlOriginal={urlOriginal}
          urlSuperposicion={urlSuperposicion}
          cargaOriginal={cargaOriginal}
          cargaSuperposicion={cargaSuperposicion}
        />
      ) : (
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
          vista={vista}
          opacidad={tipo === 'superposicion' ? opacidad : 1}
          urlOriginal={urlOriginal}
          onLoad={carga.manejarCarga}
          onError={() => {
            if (url) carga.manejarError(url);
          }}
          onReintentar={() => void carga.reintentar()}
        />
      )}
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
          vista={vista}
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
