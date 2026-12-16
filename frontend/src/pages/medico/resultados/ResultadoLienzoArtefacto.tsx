import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Spinner } from '../../../design-system';
import type { VistaEcografia } from '../visor/useVistaEcografia';
import { Anotaciones } from './ResultadoAnotaciones';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';
import type { MotivoErrorImagen } from './resultadoVistas';
import { useArrastrePan } from './useArrastrePan';
import {
  etiquetaRecurso,
  mensajeErrorCarga,
  MOTIVO_SIN_ARCHIVO,
  MOTIVO_SIN_ORIGINAL,
  textoPieVista,
  viewBoxDe,
} from './resultadoVistas';

interface ResultadoLienzoArtefactoProps {
  tipo: TipoArtefacto;
  url: string | null;
  error: boolean;
  intento: number;
  estado: 'cargando' | 'disponible' | 'no_disponible';
  actualizando: boolean;
  motivoError?: MotivoErrorImagen | null | undefined;
  ancho: number;
  alto: number;
  nodulo: NoduloInferencia | null;
  nodulos: NoduloInferencia[];
  indiceSeleccionado?: number | null | undefined;
  onSeleccionarIndice?: ((indice: number) => void) | undefined;
  mostrarAnotaciones: boolean;
  hayCajas: boolean;
  onLoad: () => void;
  onError: () => void;
  onReintentar: () => void;
  vista?: VistaEcografia | undefined;
  opacidad?: number | undefined;
  urlOriginal?: string | null | undefined;
  ocultarPie?: boolean;
}

/**
 * ## Cuándo usarlo
 * Para representar una imagen original o un artefacto verificado de una inferencia.
 * ## Cuándo no usarlo
 * No usarlo para imágenes de paciente fuera del contexto verificado.
 * ## Anatomía
 * Lienzo proporcional con encuadre compartido, mezcla de superposición, estado de carga o error,
 * anotaciones verificadas y pie contextual opcional.
 * ## Accesibilidad
 * La selección de cajas conserva foco y teclado; los estados de error se anuncian y el lienzo
 * mantiene nombre accesible al cambiar de representación.
 * ## Responsive
 * Mantiene el lienzo contenido en el ancho disponible sin recortar ni deformar la evidencia.
 */
export function ResultadoLienzoArtefacto({
  tipo,
  url,
  error,
  intento,
  estado,
  actualizando,
  motivoError,
  ancho,
  alto,
  nodulo,
  nodulos,
  indiceSeleccionado,
  onSeleccionarIndice,
  mostrarAnotaciones,
  hayCajas,
  onLoad,
  onError,
  onReintentar,
  vista,
  opacidad = 1,
  urlOriginal,
  ocultarPie = false,
}: ResultadoLienzoArtefactoProps) {
  const esHallazgos = tipo === 'hallazgos';
  const etiqueta = etiquetaRecurso(tipo, nodulo);
  const dimensionesValidas =
    Number.isFinite(ancho) && ancho > 0 && Number.isFinite(alto) && alto > 0;
  const { iniciarArrastre, moverArrastre, terminarArrastre } = useArrastrePan({
    vista,
    ancho,
    alto,
  });
  const conEncuadre =
    Boolean(vista) &&
    dimensionesValidas &&
    (vista!.zoom !== 1 ||
      vista!.pan.x !== 0 ||
      vista!.pan.y !== 0 ||
      (tipo === 'superposicion' && opacidad < 1 && Boolean(urlOriginal)));
  const viewBox =
    vista && dimensionesValidas ? viewBoxDe(ancho, alto, vista.zoom, vista.pan) : undefined;
  const mensajeAusencia = tipo === 'original' ? MOTIVO_SIN_ORIGINAL : MOTIVO_SIN_ARCHIVO;
  const mensajeError = mensajeErrorCarga(tipo, motivoError);

  return (
    <>
      <div
        className="resultado-lienzo visor-clinical"
        onPointerDown={vista ? iniciarArrastre : undefined}
        onPointerMove={vista ? moverArrastre : undefined}
        onPointerUp={vista ? terminarArrastre : undefined}
        onPointerCancel={vista ? terminarArrastre : undefined}
        onLostPointerCapture={vista ? terminarArrastre : undefined}
      >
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
              nodulos={nodulos}
              indiceSeleccionado={indiceSeleccionado}
              onSeleccionarIndice={onSeleccionarIndice}
              mostrar={mostrarAnotaciones}
              url={url}
              viewBox={conEncuadre ? viewBox : undefined}
              onLoad={onLoad}
              onError={onError}
            />
          ) : conEncuadre && viewBox ? (
            <svg
              className="resultado-lienzo-svg"
              viewBox={viewBox}
              role="img"
              aria-label={etiqueta}
              onError={onError}
            >
              {tipo === 'superposicion' && opacidad < 1 && urlOriginal ? (
                <image
                  href={urlOriginal}
                  x={0}
                  y={0}
                  width={ancho}
                  height={alto}
                  aria-hidden="true"
                />
              ) : null}
              <image
                href={url}
                x={0}
                y={0}
                width={ancho}
                height={alto}
                opacity={tipo === 'superposicion' ? opacidad : 1}
                onLoad={onLoad}
                onError={onError}
              />
            </svg>
          ) : (
            <img
              key={`${tipo}-${url}-${intento}`}
              src={url}
              alt={etiqueta}
              className="resultado-lienzo-imagen"
              draggable={false}
              onLoad={onLoad}
              onError={onError}
            />
          )
        ) : null}
        {!url && !error ? (
          <p className="resultado-lienzo-estado resultado-lienzo-texto-muted text-sm">
            {mensajeAusencia}
          </p>
        ) : null}
        {error ? (
          <div className="resultado-lienzo-estado flex flex-col items-center gap-2" role="alert">
            <p className="text-sm font-medium">{mensajeError}</p>
            <Button variant="outline" size="sm" loading={actualizando} onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        ) : null}
      </div>
      {ocultarPie ? null : (
        <div className="resultado-visor-pie">
          <p className="text-caption text-muted-foreground">{textoPieVista(tipo, nodulo)}</p>
        </div>
      )}
    </>
  );
}
