import { useEffect, useState } from 'react';
import { Callout } from '../../../design-system';
import type { CasoResumen, PacienteDetalle } from '../../../api/pacientes';
import { DialogoSubida } from './DialogoSubida';
import { FlujoInferencia } from './FlujoInferencia';
import { InferenciaContexto } from './InferenciaContexto';
import { InferenciaPreparacion } from './InferenciaPreparacion';
import { InferenciaSeleccionImagen } from './InferenciaSeleccionImagen';
import { ResumenResultado } from './ResumenResultado';
import { seguimientoActivo } from '../seguimientoTipos';
import { useCasoClinico } from '../useCasoClinico';

interface VistaDelCasoProps {
  paciente: PacienteDetalle;
  casoSeleccionado: CasoResumen;
  casos: CasoResumen[];
  onCambiarCaso: (id: string) => void;
}

/** Espacio de inferencia del paciente: contexto, selección, análisis y último resultado. */
export function VistaDelCaso({
  paciente,
  casoSeleccionado,
  casos,
  onCambiarCaso,
}: VistaDelCasoProps) {
  const clinico = useCasoClinico(casoSeleccionado.id);
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const bloqueado =
    seguimientoActivo(clinico.estadoTrabajo) || clinico.preparando || clinico.subida.guardando;
  // Con una sola ecografía no hay nada que elegir: queda lista para analizar.
  const unicaId = clinico.imagenes.length === 1 ? clinico.imagenes[0]!.id : null;
  useEffect(() => {
    if (unicaId !== null) setSeleccionadaId((actual) => actual ?? unicaId);
  }, [unicaId]);
  const seleccionada = clinico.imagenes.find((imagen) => imagen.id === seleccionadaId) ?? null;
  const trabajoImagen =
    clinico.imagenes.find((imagen) => imagen.id === clinico.trabajoImagenId) ?? null;
  const resultadoSeleccionado =
    seleccionadaId !== null && clinico.resultados.some((r) => r.imagen_id === seleccionadaId);
  const completado =
    resultadoSeleccionado ||
    (clinico.estadoTrabajo === 'completado' && clinico.trabajoImagenId === seleccionadaId);

  const cambiarCaso = (id: string) => {
    if (bloqueado) return;
    onCambiarCaso(id);
  };

  const iniciar = () => {
    if (!seleccionada || !clinico.puedeAnalizar || bloqueado) return;
    void clinico.analizar(seleccionada);
  };

  return (
    <div className="space-y-6">
      <InferenciaContexto
        pacienteCodigo={paciente.codigo}
        casos={casos}
        casoId={casoSeleccionado.id}
        onCambiarCaso={cambiarCaso}
        cambiarBloqueado={bloqueado}
      />
      <FlujoInferencia
        tieneImagen={seleccionada !== null}
        enAnalisis={seguimientoActivo(clinico.estadoTrabajo) || clinico.preparando}
        completado={completado}
      />
      {clinico.aviso && clinico.aviso !== 'Inferencia completada.' ? (
        <Callout tone="success" role="status">
          {clinico.aviso}
        </Callout>
      ) : null}
      <div className="inferencia-workspace">
        <InferenciaSeleccionImagen
          imagenes={clinico.imagenes}
          cargando={clinico.cargandoImagenes}
          error={clinico.errorImagenes}
          seleccionadaId={seleccionadaId}
          onSeleccionar={setSeleccionadaId}
          onAbrirSubida={clinico.subida.abrir}
          onReintentar={() => void clinico.cargarImagenes()}
          onRefrescar={async () => {
            await clinico.cargarImagenes();
          }}
          subidaBloqueada={bloqueado}
          seleccionBloqueada={bloqueado}
          contexto={{ codigoCaso: casoSeleccionado.codigo, codigoPaciente: paciente.codigo }}
        />
        <InferenciaPreparacion
          casoCodigo={casoSeleccionado.codigo}
          casoId={casoSeleccionado.id}
          imagen={seleccionada}
          imagenes={clinico.imagenes}
          estadoTrabajo={clinico.estadoTrabajo}
          trabajoImagen={trabajoImagen}
          errorTrabajo={clinico.errorTrabajo}
          errorConsulta={clinico.errorConsulta}
          errorOperacion={clinico.errorOperacion}
          errorResultados={clinico.errorResultados}
          puedeAnalizar={clinico.puedeAnalizar}
          preparando={clinico.preparando}
          motivoNoAnalizar={clinico.motivoNoAnalizar}
          onIniciar={iniciar}
          onReintentarConsulta={clinico.reintentarConsulta}
          onReintentarResultados={() => void clinico.cargarResultados()}
        />
      </div>
      <ResumenResultado
        resultados={clinico.resultados}
        imagenId={seleccionadaId}
        cargando={clinico.cargandoResultados}
        error={clinico.errorResultados}
        casoId={casoSeleccionado.id}
        onReintentar={() => void clinico.cargarResultados()}
      />
      <DialogoSubida
        abierto={clinico.subida.abierta}
        archivos={clinico.subida.archivos}
        guardando={clinico.subida.guardando}
        errorReconciliacion={clinico.subida.errorReconciliacion}
        onCambiarApertura={clinico.subida.cambiarApertura}
        onArchivo={clinico.subida.elegir}
        onRechazo={clinico.subida.rechazar}
        onQuitar={clinico.subida.quitar}
        onSubir={() => void clinico.subida.subir()}
      />
    </div>
  );
}
