import { Upload } from 'lucide-react';
import { Button, Callout, EmptyState, Spinner } from '../../design-system';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import type { EstadoSeguimiento } from './seguimientoTipos';
import { GaleriaImagenes } from './GaleriaImagenes';
import type { EstadoRevision } from './revision';

interface CasoEcografiasProps {
  imagenes: ImagenCaso[];
  error: string | null;
  cargando: boolean;
  analizando: string | null;
  puedeAnalizar: boolean;
  motivoNoAnalizar: string | null;
  onAnalizar: (imagen: ImagenCaso) => void;
  resultados: Inferencia[];
  onVerResultado: (inferenciaId: string) => void;
  onRefrescar: () => Promise<void>;
  onReintentar: () => void;
  onSubir: () => void;
  contexto: { codigoCaso: string; codigoPaciente: string };
  estadoTrabajo: EstadoSeguimiento;
  trabajoImagenId: string | null;
  revision: Record<string, EstadoRevision>;
  pacienteId?: string | undefined;
  cargandoResultados?: boolean;
  errorResultados?: string | null;
  onReintentarResultados?: (() => void) | undefined;
  imagenInicial?: string | null | undefined;
}

/** Pestaña de ecografías del caso; conserva la galería mientras se renueva la URL. */
export function CasoEcografias({
  imagenes,
  error,
  cargando,
  analizando,
  puedeAnalizar,
  motivoNoAnalizar,
  onAnalizar,
  resultados,
  onVerResultado,
  onRefrescar,
  onReintentar,
  onSubir,
  contexto,
  estadoTrabajo,
  trabajoImagenId,
  revision,
  pacienteId,
  cargandoResultados = false,
  errorResultados = null,
  onReintentarResultados,
  imagenInicial = null,
}: CasoEcografiasProps) {
  const hayImagenes = imagenes.length > 0;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Ecografías del caso</h2>
        {hayImagenes && !error && !cargando ? (
          <Button onClick={onSubir}>
            <Upload aria-hidden="true" className="size-4" />
            Subir ecografía
          </Button>
        ) : null}
      </div>
      {error && !hayImagenes ? (
        <Callout tone="danger" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : cargando && !hayImagenes ? (
        <Spinner label="Cargando las ecografías" />
      ) : hayImagenes ? (
        <>
          {error ? (
            <Callout tone="warning" title="Listado sin actualizar" role="alert">
              {error} Las ecografías mostradas pueden no incluir la última actualización.
            </Callout>
          ) : null}
          {cargando ? (
            <p className="text-small text-muted-foreground" role="status">
              Actualizando las ecografías…
            </p>
          ) : null}
          <GaleriaImagenes
            imagenes={imagenes}
            analizando={analizando}
            puedeAnalizar={puedeAnalizar}
            motivoNoAnalizar={motivoNoAnalizar}
            onAnalizar={onAnalizar}
            resultados={resultados}
            onVerResultado={onVerResultado}
            onRefrescarImagenes={onRefrescar}
            contexto={contexto}
            estadoTrabajo={estadoTrabajo}
            trabajoImagenId={trabajoImagenId}
            revision={revision}
            pacienteId={pacienteId}
            cargandoResultados={cargandoResultados}
            errorResultados={errorResultados}
            onReintentarResultados={onReintentarResultados}
            imagenInicial={imagenInicial}
          />
        </>
      ) : (
        <EmptyState
          title="Este caso todavía no tiene ecografías"
          description="Sube una ecografía PNG o JPEG para poder analizarla."
          action={
            <Button onClick={onSubir}>
              <Upload aria-hidden="true" className="size-4" />
              Subir ecografía
            </Button>
          }
        />
      )}
    </section>
  );
}
