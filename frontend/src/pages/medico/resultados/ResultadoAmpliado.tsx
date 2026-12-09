import type { NoduloInferencia } from '../../../api/resultados';
import { Anotaciones } from './ResultadoAnotaciones';
import { Dialog } from '../../../design-system';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';

interface ResultadoAmpliadoProps {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  tipo: TipoArtefacto;
  indiceNodulo: number | null | undefined;
  url: string;
  error: boolean;
  onError: () => void;
  anotaciones?:
    | {
        ancho: number;
        alto: number;
        nodulos: NoduloInferencia[];
        indiceSeleccionado: number | null | undefined;
        mostrar: boolean;
      }
    | undefined;
}

/** Vista ampliada de una representación; conserva la URL firmada ya resuelta. */
export function ResultadoAmpliado({
  abierto,
  onOpenChange,
  tipo,
  indiceNodulo,
  url,
  error,
  onError,
  anotaciones,
}: ResultadoAmpliadoProps) {
  return (
    <Dialog
      open={abierto}
      onOpenChange={onOpenChange}
      title={`${ETIQUETAS[tipo]}${tipo !== 'original' && tipo !== 'hallazgos' && indiceNodulo != null ? ` · Nódulo ${indiceNodulo}` : ''}`}
      description="Vista ampliada del recurso de la inferencia."
      size="wide"
    >
      {error ? (
        <p className="text-sm text-muted-foreground">No se pudo cargar el recurso ampliado.</p>
      ) : (
        <div className="resultado-lienzo resultado-lienzo-ampliado visor-clinical">
          {anotaciones ? (
            <Anotaciones
              {...anotaciones}
              url={url}
              onSeleccionarIndice={undefined}
              onError={onError}
            />
          ) : (
            <img
              src={url}
              alt={`Vista ampliada: ${ETIQUETAS[tipo].toLowerCase()}`}
              className="resultado-lienzo-imagen"
              draggable={false}
              onError={onError}
            />
          )}
        </div>
      )}
    </Dialog>
  );
}
