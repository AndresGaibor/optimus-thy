import { ChevronRight, Download, Eye, EyeOff, FileText, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ActionsMenu, Button, Callout, type ActionsMenuItem } from '../../design-system';
import type { CasoDetalle } from '../../api/casos';
import { useSesionOpcional } from '../../session/SessionContext';
import { ExportarPaciente } from './ExportarPaciente';
import { useIdentidadVisible } from './inferencia/useIdentidadVisible';
import { formatearFecha } from './formato';

interface CasoEncabezadoProps {
  caso: CasoDetalle | null;
  errorExportacion: string | null;
  onErrorExportacion: (mensaje: string | null) => void;
  /** Resumen compacto integrado en la misma superficie del encabezado. */
  resumen?: ReactNode;
}

/** Ruta, título, contexto real del caso, identidad bajo demanda y acciones secundarias. */
export function CasoEncabezado({
  caso,
  errorExportacion,
  onErrorExportacion,
  resumen,
}: CasoEncabezadoProps) {
  const location = useLocation();
  const casoCreado =
    (location.state as { casoCreado?: boolean } | null)?.casoCreado === true && caso !== null;
  const [exportacionAbierta, setExportacionAbierta] = useState(false);
  const exportacionAbiertaAnterior = useRef(false);
  useEffect(() => {
    const estabaAbierta = exportacionAbiertaAnterior.current;
    exportacionAbiertaAnterior.current = exportacionAbierta;
    if (!estabaAbierta || exportacionAbierta) return undefined;
    const temporizador = window.setTimeout(() => {
      document.querySelector<HTMLButtonElement>('button[aria-label="Acciones del caso"]')?.focus();
    }, 0);
    return () => window.clearTimeout(temporizador);
  }, [exportacionAbierta]);
  const sesion = useSesionOpcional();
  const puedeVerIdentidad = Boolean(
    caso?.paciente_id && sesion?.permisos.includes('paciente.leer'),
  );
  const puedeExportar = Boolean(sesion?.permisos.includes('paciente.leer'));
  const claveSesion = sesion
    ? `${sesion.usuario?.id ?? '-'}:${sesion.rolActivo ?? '-'}:${sesion.permisos.join(',')}`
    : '';
  const { identidad, cargando, error, mostrar, ocultar } = useIdentidadVisible(
    caso?.paciente_id,
    puedeVerIdentidad,
    claveSesion,
  );
  const accionesSecundarias: ActionsMenuItem[] = caso
    ? [
        ...(puedeVerIdentidad
          ? [
              {
                label: identidad ? 'Ocultar identidad' : 'Mostrar identidad',
                icon: identidad ? EyeOff : Eye,
                disabled: cargando,
                onSelect: () => {
                  if (identidad) ocultar();
                  else void mostrar();
                },
                title: identidad
                  ? 'Ocultar el nombre del paciente'
                  : 'Consultar y mostrar el nombre del paciente',
              },
            ]
          : []),
        {
          label: 'Exportar datos del paciente',
          icon: Download,
          onSelect: () => setExportacionAbierta(true),
          disabled: !puedeExportar,
          title: puedeExportar
            ? 'Exportar datos del paciente con confirmación'
            : 'No tienes permiso para exportar datos del paciente.',
        },
      ]
    : [];

  return (
    <div className="caso-encabezado flex flex-col gap-2 rounded-card border border-border bg-surface px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <nav
          aria-label="Ruta del caso"
          className="flex min-w-0 flex-wrap items-center gap-1 text-small"
        >
          <Link
            to="/medico/pacientes"
            className="inline-flex min-h-7 items-center font-medium text-primary hover:underline"
          >
            Pacientes
          </Link>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words text-muted-foreground">
            {caso?.paciente_codigo ?? '—'}
            {identidad ? (
              <span className="font-medium text-foreground">
                {' '}
                · {identidad.nombres} {identidad.apellidos}
              </span>
            ) : null}
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span aria-current="page" className="font-medium text-foreground">
            {caso?.codigo ?? 'Caso'}
          </span>
        </nav>
        {caso ? (
          <p className="text-small text-muted-foreground">
            Creado el {formatearFecha(caso.creado_en)}.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-title font-semibold text-foreground">
          {caso ? 'Caso clínico' : 'Caso'}
        </h1>
        {caso ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link
                to={`/medico/pacientes/${encodeURIComponent(caso.paciente_id)}/inferencia?caso=${encodeURIComponent(caso.id)}`}
              >
                Analizar ecografías
              </Link>
            </Button>
            <ActionsMenu label="Acciones del caso" items={accionesSecundarias} />
            <ExportarPaciente
              pacienteId={caso.paciente_id}
              pacienteCodigo={caso.paciente_codigo}
              abierto={exportacionAbierta}
              onError={onErrorExportacion}
              onDialogoAbiertoChange={setExportacionAbierta}
            />
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="text-small text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {resumen ? <div className="border-t border-border pt-2">{resumen}</div> : null}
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
      {errorExportacion && !exportacionAbierta ? (
        <Callout tone="danger" title="Error" role="alert">
          {errorExportacion}
        </Callout>
      ) : null}
    </div>
  );
}
