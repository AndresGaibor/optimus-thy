import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Spinner } from '../../../design-system';
import { Anotaciones } from './ResultadoAnotaciones';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';
import type { MotivoErrorImagen } from './resultadoVistas';
import {
  etiquetaRecurso,
  MOTIVO_SIN_ARCHIVO,
  MOTIVO_SIN_ORIGINAL,
  textoPieVista,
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
}

/**
 * ## Cuándo usarlo
 * Para representar una imagen original o un artefacto verificado de una inferencia.
 * ## Cuándo no usarlo
 * No usarlo para imágenes de paciente fuera del contexto verificado.
 * ## Anatomía
 * Lienzo proporcional, estado de carga o error, anotaciones verificadas y pie contextual.
 * ## Accesibilidad
 * La selección de cajas conserva foco y teclado; los estados de error se anuncian.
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
}: ResultadoLienzoArtefactoProps) {
  const esHallazgos = tipo === 'hallazgos';
  const etiqueta = etiquetaRecurso(tipo, nodulo);
  const mensajeAusencia = tipo === 'original' ? MOTIVO_SIN_ORIGINAL : MOTIVO_SIN_ARCHIVO;
  const mensajeError =
    motivoError === 'permiso'
      ? 'No tienes permiso para ver esta imagen o el enlace expiró.'
      : motivoError === 'ausente'
        ? tipo === 'original'
          ? 'La imagen original ya no está disponible para este análisis.'
          : 'El recurso ya no está disponible para este análisis.'
        : 'No se pudo cargar la imagen. Revisa la conexión e inténtalo de nuevo.';

  return (
    <>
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
              nodulos={nodulos}
              indiceSeleccionado={indiceSeleccionado}
              onSeleccionarIndice={onSeleccionarIndice}
              mostrar={mostrarAnotaciones}
              url={url}
              onLoad={onLoad}
              onError={onError}
            />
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
      <div className="resultado-visor-pie">
        <p className="text-caption text-muted-foreground">{textoPieVista(tipo, nodulo)}</p>
      </div>
    </>
  );
}
