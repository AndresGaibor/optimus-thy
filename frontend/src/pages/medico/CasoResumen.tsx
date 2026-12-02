import { Button } from '../../design-system';
import type { CasoDetalle } from '../../api/casos';
import type { EstadoConsentimiento } from './casoUtils';

interface CasoResumenProps {
  caso: CasoDetalle | null;
  cargandoCaso: boolean;
  errorCaso: string | null;
  cantidadResultados: number;
  cargandoResultados: boolean;
  errorResultados: string | null;
  consentimiento: EstadoConsentimiento;
  onConsultarConsentimientos: () => void;
}

const ETIQUETA_CONSENTIMIENTO: Record<EstadoConsentimiento, string> = {
  vigente: 'Vigente',
  no_vigente: 'No vigente',
  sin_verificar: 'Sin verificar',
  cargando: 'Sin verificar',
};

function cantidad(
  valor: number | undefined,
  cargando: boolean,
  error: string | null,
): { texto: string; disponible: boolean } {
  if (error) return { texto: 'No disponible', disponible: false };
  if (cargando || valor === undefined) return { texto: '—', disponible: false };
  return { texto: String(valor), disponible: true };
}

/** Banda única con los conteos reales del caso y el estado del requisito de análisis. */
export function CasoResumen({
  caso,
  cargandoCaso,
  errorCaso,
  cantidadResultados,
  cargandoResultados,
  errorResultados,
  consentimiento,
  onConsultarConsentimientos,
}: CasoResumenProps) {
  const imagenes = cantidad(caso?.imagenes, cargandoCaso, errorCaso);
  const documentos = cantidad(caso?.documentos, cargandoCaso, errorCaso);
  const inferencias = cantidad(cantidadResultados, cargandoResultados, errorResultados);

  return (
    <section
      aria-label="Resumen del caso"
      className="rounded-card border border-border bg-surface p-4 sm:p-5"
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-border">
        <div className="flex flex-col gap-1 sm:px-4 sm:first:pl-0">
          <dt className="text-small text-muted-foreground">Ecografías</dt>
          <dd className="text-3xl font-semibold text-foreground">{imagenes.texto}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:px-4">
          <dt className="text-small text-muted-foreground">Documentos</dt>
          <dd className="text-3xl font-semibold text-foreground">{documentos.texto}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:px-4">
          <dt className="text-small text-muted-foreground">Inferencias cargadas</dt>
          <dd className="text-3xl font-semibold text-foreground">{inferencias.texto}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:px-4 sm:last:pr-0">
          <dt className="text-small text-muted-foreground">Consentimiento de atención</dt>
          <dd className="text-sm font-medium text-foreground">
            {ETIQUETA_CONSENTIMIENTO[consentimiento]}
          </dd>
          <dd>
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={onConsultarConsentimientos}
            >
              Consultar
            </Button>
          </dd>
        </div>
      </dl>
    </section>
  );
}
