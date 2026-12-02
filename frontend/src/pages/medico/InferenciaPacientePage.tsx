import { Link, useParams } from 'react-router-dom';
import { Button, PageHeader } from '../../design-system';
import {
  CargandoPaciente,
  PacienteNoDisponible,
  PacienteSinCasos,
  SeleccionandoCaso,
} from './inferencia/EstadosDelPaciente';
import { SelectorPaciente } from './inferencia/SelectorPaciente';
import { VistaDelCaso } from './inferencia/VistaDelCaso';
import { useInferenciaPaciente } from './useInferenciaPaciente';

function InferenciaDePaciente({ pacienteId }: { pacienteId: string }) {
  const { paciente, cargando, error, casos, casoSeleccionado, cambiarCaso, recargar } =
    useInferenciaPaciente(pacienteId);

  if (cargando) return <CargandoPaciente />;
  if (paciente === null) return <PacienteNoDisponible mensaje={error} onReintentar={recargar} />;
  if (casos.length === 0) return <PacienteSinCasos paciente={paciente} onCasoCreado={recargar} />;
  if (casoSeleccionado === null) return <SeleccionandoCaso />;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Inferencia de IA"
        description="Selecciona una ecografía del caso para iniciar un análisis asistido."
        actions={
          <Button asChild variant="outline">
            <Link to={`/medico/casos/${casoSeleccionado.id}`}>Abrir caso clínico</Link>
          </Button>
        }
      />
      <VistaDelCaso
        key={casoSeleccionado.id}
        paciente={paciente}
        casoSeleccionado={casoSeleccionado}
        casos={casos}
        onCambiarCaso={cambiarCaso}
      />
    </section>
  );
}

/** Ruta de inferencia; sin `id` muestra el selector de paciente. */
export function InferenciaPacientePage() {
  const { id } = useParams<{ id: string }>();
  if (id === undefined || id === '') {
    return <SelectorPaciente />;
  }
  return <InferenciaDePaciente pacienteId={id} />;
}
