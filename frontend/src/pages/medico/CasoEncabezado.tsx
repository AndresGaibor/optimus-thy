import { ChevronRight, FileText, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, Callout, PageHeader } from '../../design-system';
import type { CasoDetalle } from '../../api/casos';
import type { IdentidadPaciente } from '../../api/pacientes';
import { useSesionOpcional } from '../../session/SessionContext';
import { DialogoVerificacionPaciente } from './inferencia/DialogoVerificacionPaciente';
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
  const location = useLocation();
  const casoCreado =
    (location.state as { casoCreado?: boolean } | null)?.casoCreado === true && caso !== null;
  const [exportacionAbierta, setExportacionAbierta] = useState(false);
  const sesion = useSesionOpcional();
  const puedeVerIdentidad = Boolean(
    caso?.paciente_id && sesion?.permisos.includes('paciente.leer'),
  );
  const [dialogoIdentidad, setDialogoIdentidad] = useState(false);
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const claveSesion = sesion
    ? `${sesion.usuario?.id ?? '-'}:${sesion.rolActivo ?? '-'}:${sesion.permisos.join(',')}`
    : '';
  useEffect(() => {
    setIdentidad(null);
    setDialogoIdentidad(false);
  }, [caso?.paciente_id, claveSesion]);
  const pacienteIdentidad =
    dialogoIdentidad && puedeVerIdentidad && caso
      ? { id: caso.paciente_id, codigo: caso.paciente_codigo }
      : null;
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
        <span className="text-muted-foreground">
          {caso?.paciente_codigo ?? '—'}
          {identidad ? ` · ${identidad.nombres} ${identidad.apellidos}` : ''}
        </span>
        {puedeVerIdentidad ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-7 px-0 underline underline-offset-2"
            onClick={() => setDialogoIdentidad(true)}
          >
            Ver identidad
          </Button>
        ) : null}
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
        <span aria-current="page" className="font-medium text-foreground">
          {caso?.codigo ?? 'Caso'}
        </span>
      </nav>
      <PageHeader
        title={caso ? 'Caso clínico' : 'Caso'}
        description={caso ? `Creado el ${formatearFecha(caso.creado_en)}.` : undefined}
        actions={
          caso ? (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary">
                <Link
                  to={`/medico/pacientes/${encodeURIComponent(caso.paciente_id)}/inferencia?caso=${encodeURIComponent(caso.id)}`}
                >
                  Analizar ecografías
                </Link>
              </Button>
              <ExportarPaciente
                pacienteId={caso.paciente_id}
                onError={onErrorExportacion}
                onDialogoAbiertoChange={setExportacionAbierta}
              />
            </div>
          ) : undefined
        }
      />
      {casoCreado ? (
        <Callout tone="success" title="Caso creado">
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to={`/medico/casos/${encodeURIComponent(caso!.id)}?tab=ficha`}>
                <FileText aria-hidden="true" className="size-4" />
                Continuar a ficha clínica
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link to={`/medico/casos/${encodeURIComponent(caso!.id)}?tab=ecografias`}>
                <Upload aria-hidden="true" className="size-4" />
                Cargar ecografías
              </Link>
            </Button>
          </div>
        </Callout>
      ) : null}
      <DialogoVerificacionPaciente
        paciente={pacienteIdentidad}
        modo="contexto"
        onCerrar={() => setDialogoIdentidad(false)}
        onIdentidadVerificada={setIdentidad}
      />
      {errorExportacion && !exportacionAbierta ? (
        <Callout tone="danger" title="Error" role="alert">
          {errorExportacion}
        </Callout>
      ) : null}
    </div>
  );
}
