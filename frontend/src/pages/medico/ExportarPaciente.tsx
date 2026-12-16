import { Download } from 'lucide-react';
import { useState } from 'react';
import {
  exportarDatosPaciente,
  type FormatoExportacionPaciente,
} from '../../api/exportacion-paciente';
import { usePermisosSesion } from '../../session/SessionContext';
import { Button, Callout, Dialog, DialogClose, Select } from '../../design-system';

interface Props {
  pacienteId: string;
  pacienteCodigo?: string | undefined;
  deshabilitado?: boolean;
  /** Abierto controlado; si se omite, el componente gestiona su disparador y estado. */
  abierto?: boolean;
  onError: (mensaje: string | null) => void;
  onDialogoAbiertoChange?: (abierto: boolean) => void;
}

/** Exportación auditada del paciente, con confirmación explícita de alcance y formato. */
export function ExportarPaciente({
  pacienteId,
  pacienteCodigo,
  deshabilitado = false,
  abierto: abiertoControlado,
  onError,
  onDialogoAbiertoChange,
}: Props) {
  const [formato, setFormato] = useState<FormatoExportacionPaciente>('json');
  const [abiertoInterno, setAbiertoInterno] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const puedeExportar = usePermisosSesion().includes('paciente.leer');
  const controlado = abiertoControlado !== undefined;
  const abierto = controlado ? abiertoControlado : abiertoInterno;

  const exportar = async () => {
    if (exportando || sinPermiso || deshabilitado) return;
    setExportando(true);
    setError(null);
    onError(null);
    try {
      await exportarDatosPaciente(pacienteId, formato);
      cambiarAbierto(false);
    } catch {
      const mensaje = 'No se pudieron exportar los datos del paciente.';
      setError(mensaje);
      onError(mensaje);
    } finally {
      setExportando(false);
    }
  };

  const cambiarAbierto = (siguiente: boolean) => {
    if (!controlado) setAbiertoInterno(siguiente);
    onDialogoAbiertoChange?.(siguiente);
  };

  const sinPermiso = !puedeExportar;

  return (
    <>
      {controlado ? null : (
        <>
          <span
            {...(sinPermiso
              ? { title: 'No tienes permiso para exportar datos del paciente.' }
              : {})}
          >
            <Button
              variant="outline"
              aria-label="Exportar datos del paciente"
              disabled={sinPermiso || deshabilitado}
              onClick={() => {
                setError(null);
                onError(null);
                cambiarAbierto(true);
              }}
            >
              <Download aria-hidden="true" className="size-4" />
              Exportar datos del paciente
            </Button>
          </span>
          {sinPermiso ? (
            <span className="sr-only">No tienes permiso para exportar datos del paciente.</span>
          ) : null}
        </>
      )}
      <Dialog
        open={abierto}
        onOpenChange={cambiarAbierto}
        closeDisabled={exportando}
        title="Exportar datos del paciente"
        description="Confirma el formato antes de generar una descarga auditada."
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary" disabled={exportando}>
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={() => void exportar()}
              disabled={exportando || sinPermiso || deshabilitado}
              loading={exportando}
            >
              Confirmar y descargar
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground">
            Incluye datos de identificación y un resumen de casos y análisis. No incluye ecografías
            ni documentos adjuntos.
          </p>
          {pacienteCodigo ? (
            <p className="text-sm text-foreground">
              Paciente: <strong>{pacienteCodigo}</strong>
            </p>
          ) : null}
          <p className="text-sm text-foreground">
            JSON: estructurado; CSV: tabla para hojas de cálculo. El archivo puede contener datos
            personales y datos sensibles; debe manejarse según la política institucional.
          </p>
          <Select
            aria-label="Formato de exportación"
            containerClassName="w-full"
            value={formato}
            onChange={(evento) => setFormato(evento.target.value as FormatoExportacionPaciente)}
          >
            <option value="json">JSON — estructurado</option>
            <option value="csv">CSV — tabla para hojas de cálculo</option>
          </Select>
          {error ? (
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}
