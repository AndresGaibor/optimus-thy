import { Activity, FileText, ScanLine } from 'lucide-react';
import type { CasoDetalle } from '../../api/casos';
import { MetricCard, MetricStrip } from '../../design-system';

interface CasoResumenProps {
  caso: CasoDetalle | null;
  cargandoCaso: boolean;
  errorCaso: string | null;
  cantidadResultados: number;
  cargandoResultados: boolean;
  errorResultados: string | null;
}

function cantidad(
  valor: number | undefined,
  cargando: boolean,
  error: string | null,
): { texto: string; disponible: boolean } {
  if (error) return { texto: 'No disponible', disponible: false };
  if (cargando || valor === undefined) return { texto: '—', disponible: false };
  return { texto: String(valor), disponible: true };
}

/** Conteos reales del caso, en una banda compacta. */
export function CasoResumen({
  caso,
  cargandoCaso,
  errorCaso,
  cantidadResultados,
  cargandoResultados,
  errorResultados,
}: CasoResumenProps) {
  const imagenes = cantidad(caso?.imagenes, cargandoCaso, errorCaso);
  const documentos = cantidad(caso?.documentos, cargandoCaso, errorCaso);
  const inferencias = cantidad(cantidadResultados, cargandoResultados, errorResultados);

  return (
    <MetricStrip label="Resumen del caso">
      <MetricCard
        label="Ecografías"
        value={imagenes.texto}
        detail="Estudios cargados"
        icon={<ScanLine aria-hidden="true" className="size-3.5" />}
      />
      <MetricCard
        label="Documentos"
        value={documentos.texto}
        detail="Adjuntos clínicos"
        icon={<FileText aria-hidden="true" className="size-3.5" />}
      />
      <MetricCard
        label="Análisis realizados"
        value={inferencias.texto}
        detail="Inferencias del caso"
        icon={<Activity aria-hidden="true" className="size-3.5" />}
      />
    </MetricStrip>
  );
}
