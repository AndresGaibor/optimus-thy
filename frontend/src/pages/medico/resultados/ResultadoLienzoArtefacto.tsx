import { Maximize2 } from 'lucide-react';
import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Spinner } from '../../../design-system';
import { Anotaciones } from './ResultadoAnotaciones';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';

interface ResultadoLienzoArtefactoProps {
  tipo: TipoArtefacto;
  url: string | null;
  error: boolean;
  intento: number;
  estado: 'cargando' | 'disponible' | 'no_disponible';
  actualizando: boolean;
  ancho: number;
  alto: number;
  nodulos: NoduloInferencia[];
  indiceSeleccionado?: number | null | undefined;
  onSeleccionarIndice?: ((indice: number) => void) | undefined;
  mostrarAnotaciones: boolean;
  hayCajas: boolean;
  onLoad: () => void;
  onError: () => void;
  onReintentar: () => void;
  onAmpliar: () => void;
}

/**
 * ## Cuándo usarlo
 * Para representar una imagen original o un artefacto de una inferencia.
 * ## Cuándo no usarlo
 * No usarlo para imágenes de paciente fuera del contexto verificado.
 * ## Anatomía
 * Lienzo, estado de carga/error, anotaciones verificadas y acción de ampliación.
 * ## Accesibilidad
 * La selección de cajas conserva foco y teclado; los estados se anuncian.
 * ## Responsive
 * Mantiene el lienzo contenido en el ancho disponible.
 */
export function ResultadoLienzoArtefacto({
  tipo,
  url,
  error,
  intento,
  estado,
  actualizando,
  ancho,
  alto,
  nodulos,
  indiceSeleccionado,
  onSeleccionarIndice,
  mostrarAnotaciones,
  hayCajas,
  onLoad,
  onError,
  onReintentar,
  onAmpliar,
}: ResultadoLienzoArtefactoProps) {
  const esHallazgos = tipo === 'hallazgos';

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
              alt={`Recurso ${ETIQUETAS[tipo].toLowerCase()} de la inferencia`}
              className="resultado-lienzo-imagen"
              draggable={false}
              onLoad={onLoad}
              onError={onError}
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
            <Button variant="outline" size="sm" loading={actualizando} onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3">
        <p className="text-caption text-muted-foreground">
          {esHallazgos && mostrarAnotaciones && hayCajas
            ? 'Cajas del modelo sobre la imagen original; no es una localización clínica validada.'
            : nodulos.length > 0 && !hayCajas
              ? 'No hay geometría verificable para dibujar hallazgos sobre el original.'
              : 'Las representaciones derivadas conservan la evidencia original.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!url || error || estado !== 'disponible'}
          onClick={onAmpliar}
        >
          <Maximize2 aria-hidden="true" />
          Ampliar visor
        </Button>
      </div>
    </>
  );
}
