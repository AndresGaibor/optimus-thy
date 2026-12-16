import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, EmptyState, Spinner } from '../../../design-system';
import type { PacienteDetalle } from '../../../api/pacientes';
import { crearCaso } from '../../../api/casos';

/** Estado de carga del paciente. */
export function CargandoPaciente() {
  return <Spinner size="lg" label="Cargando el paciente" />;
}

/** Error al cargar el paciente, con reintento y vuelta al listado. */
export function PacienteNoDisponible({
  mensaje,
  onReintentar,
}: {
  mensaje: string | null;
  onReintentar: () => void;
}) {
  const titulo = mensaje?.startsWith('Tu sesión ha expirado')
    ? 'Sesión expirada'
    : mensaje?.startsWith('No tienes permiso')
      ? 'Sin permiso'
      : 'No se pudo cargar el paciente';

  return (
    <Callout tone="danger" title={titulo} role="alert">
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
  const claveRef = useRef<string | null>(null);

  const crear = async () => {
    if (creando) return;
    const clave = claveRef.current ?? crypto.randomUUID();
    claveRef.current = clave;
    setCreando(true);
    setError(null);
    try {
      await crearCaso(paciente.id, clave);
      claveRef.current = null;
      onCasoCreado();
    } catch {
      setError('No se pudo crear el caso. Reintenta la operación.');
    } finally {
      setCreando(false);
    }
  };

  return (
    <section className="space-y-4">
      {error ? (
        <Callout tone="danger" title="No se pudo crear el caso" role="alert">
          {error}
        </Callout>
      ) : null}
      <EmptyState
        as="h2"
        title="Este paciente todavía no tiene casos"
        description={`Paciente ${paciente.codigo}. Crea un caso para cargar ecografías y ejecutar el análisis.`}
        action={
          <Button onClick={() => void crear()} disabled={creando}>
            {creando ? 'Creando caso…' : 'Crear caso'}
          </Button>
        }
      />
      <Button asChild variant="outline">
        <Link to="/medico/pacientes">Volver a pacientes</Link>
      </Button>
    </section>
  );
}

/** Transición mientras se resuelve el caso seleccionado. */
export function SeleccionandoCaso() {
  return <Spinner size="lg" label="Seleccionando el caso" />;
}
