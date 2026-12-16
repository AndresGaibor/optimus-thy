import { useParams } from 'react-router-dom';
import { Callout, PageHeader } from '../../design-system';
import {
  CargandoPaciente,
  PacienteNoDisponible,
  PacienteSinCasos,
} from './inferencia/EstadosDelPaciente';
import { SeleccionCasos } from './inferencia/SeleccionCasos';
import { SelectorPaciente } from './inferencia/SelectorPaciente';
import { VistaDelCaso } from './inferencia/VistaDelCaso';
import { useInferenciaPaciente } from './useInferenciaPaciente';

function InferenciaDePaciente({ pacienteId }: { pacienteId: string }) {
  const {
    paciente,
    cargando,
    error,
    errorCaso,
    casos,
    casoSeleccionado,
    imagenId,
    cambiarCaso,
    cambiarImagen,
    recargar,
  } = useInferenciaPaciente(pacienteId);

  return (
    <section className="space-y-4">
      <PageHeader title="Análisis de IA" />
      {cargando ? <CargandoPaciente /> : null}
      {!cargando && paciente === null ? (
        <PacienteNoDisponible mensaje={error} onReintentar={recargar} />
      ) : null}
      {!cargando && paciente !== null && errorCaso ? (
        <Callout tone="danger" title="Contexto de caso no válido" role="alert">
          {errorCaso}
        </Callout>
      ) : null}
      {!cargando && paciente !== null && casos.length === 0 ? (
        <PacienteSinCasos paciente={paciente} onCasoCreado={recargar} />
      ) : null}
      {!cargando && paciente !== null && casos.length > 0 && casoSeleccionado === null ? (
        <SeleccionCasos casos={casos} onAbrir={cambiarCaso} />
      ) : null}
      {!cargando && paciente !== null && casoSeleccionado !== null ? (
        <VistaDelCaso
          key={casoSeleccionado.id}
          paciente={paciente}
          casoSeleccionado={casoSeleccionado}
          casos={casos}
          imagenUrl={imagenId}
          onCambiarImagenUrl={cambiarImagen}
          onCambiarCaso={cambiarCaso}
        />
      ) : null}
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
