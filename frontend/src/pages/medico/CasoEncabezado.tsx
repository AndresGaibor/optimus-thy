import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Callout, PageHeader } from '../../design-system';
import type { CasoDetalle } from '../../api/casos';
import { ExportarPaciente } from './ExportarPaciente';
import { formatearFecha } from './formato';

interface CasoEncabezadoProps {
  caso: CasoDetalle | null;
  errorExportacion: string | null;
  onErrorExportacion: (mensaje: string | null) => void;
}

/** Ruta, título, contexto real del caso y exportación autorizada del paciente. */
export function CasoEncabezado({
  caso,
  errorExportacion,
  onErrorExportacion,
}: CasoEncabezadoProps) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Ruta del caso" className="flex flex-wrap items-center gap-1 text-small">
        <Link
          to="/medico/pacientes"
          className="inline-flex min-h-7 items-center font-medium text-primary hover:underline"
        >
          Pacientes
        </Link>
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="text-muted-foreground">{caso?.paciente_codigo ?? '—'}</span>
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
        <span aria-current="page" className="font-medium text-foreground">
          {caso?.codigo ?? 'Caso'}
        </span>
      </nav>
      <PageHeader
        title={caso ? `Caso ${caso.codigo}` : 'Caso'}
        description={
          caso
            ? `Paciente ${caso.paciente_codigo} · Creado el ${formatearFecha(caso.creado_en)}.`
            : undefined
        }
        actions={
          caso ? (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link
                  to={`/medico/pacientes/${encodeURIComponent(caso.paciente_id)}/inferencia?caso=${encodeURIComponent(caso.id)}`}
                >
                  Analizar ecografías
                </Link>
              </Button>
              <ExportarPaciente pacienteId={caso.paciente_id} onError={onErrorExportacion} />
            </div>
          ) : undefined
        }
      />
      {errorExportacion ? (
        <Callout tone="danger" title="Error" role="alert">
          {errorExportacion}
        </Callout>
      ) : null}
    </div>
  );
}
