import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Callout,
  EmptyState,
  PageHeader,
  Spinner,
  SupportNotice,
} from '../../../design-system';
import type { PacienteDetalle } from '../../../api/pacientes';
import { crearCaso } from '../../../api/casos';

const DESCRIPCION = 'Selecciona un paciente y un caso para analizar sus ecografías.';

/** Estado de carga del paciente. */
export function CargandoPaciente() {
  return (
    <section className="space-y-6">
      <PageHeader title="Inferencia de IA" description={DESCRIPCION} />
      <Spinner size="lg" label="Cargando el paciente" />
    </section>
  );
}

/** Error al cargar el paciente, con reintento y vuelta al listado. */
export function PacienteNoDisponible({
  mensaje,
  onReintentar,
}: {
  mensaje: string | null;
  onReintentar: () => void;
}) {
  return (
    <section className="space-y-6">
      <PageHeader title="Inferencia de IA" description={DESCRIPCION} />
      <Callout tone="danger" title="No se pudo cargar el paciente" role="alert">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>{mensaje ?? 'No se pudo cargar el paciente.'}</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/medico/pacientes">Volver a pacientes</Link>
            </Button>
          </div>
        </div>
      </Callout>
    </section>
  );
}

/** Estado del paciente que todavía no tiene casos: permite crear el primero. */
export function PacienteSinCasos({
  paciente,
  onCasoCreado,
}: {
  paciente: PacienteDetalle;
  onCasoCreado: () => void;
}) {
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const crear = async () => {
    setCreando(true);
    setError(null);
    try {
      await crearCaso(paciente.id);
      onCasoCreado();
    } catch {
      setError('No se pudo crear el caso. Reintenta la operación.');
      setCreando(false);
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Inferencia de IA"
        eyebrow={`Paciente ${paciente.codigo}`}
        description={DESCRIPCION}
        actions={
          <Button asChild variant="outline">
            <Link to="/medico/pacientes">Volver a pacientes</Link>
          </Button>
        }
      />
      <SupportNotice context="inferencia" compact />
      {error ? (
        <Callout tone="danger" title="No se pudo crear el caso" role="alert">
          {error}
        </Callout>
      ) : null}
      <EmptyState
        as="h2"
        title="Sin casos registrados"
        description="Crea un caso para cargar ecografías y ejecutar el análisis."
        action={
          <Button onClick={() => void crear()} disabled={creando}>
            {creando ? 'Creando caso…' : 'Crear caso'}
          </Button>
        }
      />
    </section>
  );
}

/** Transición mientras se resuelve el caso seleccionado. */
export function SeleccionandoCaso() {
  return (
    <section className="space-y-6">
      <PageHeader title="Inferencia de IA" description={DESCRIPCION} />
      <Spinner size="lg" label="Seleccionando el caso" />
    </section>
  );
}
