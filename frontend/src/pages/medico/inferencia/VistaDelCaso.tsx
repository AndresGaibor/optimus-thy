import { Callout } from '../../../design-system';
import type { CasoResumen, PacienteDetalle } from '../../../api/pacientes';
import { useEstadoWorkspaceCaso } from './useEstadoWorkspaceCaso';
import { AvisoUltimoResultado } from './AvisoUltimoResultado';
import { DialogoSubida } from './DialogoSubida';

import { InferenciaContexto } from './InferenciaContexto';
import { WorkspacePanelCaso } from './WorkspacePanelCaso';
import { InferenciaSeleccionImagen } from './InferenciaSeleccionImagen';

import { ResultadoArtefactos } from '../resultados/ResultadoArtefactos';
import { seguimientoActivo } from '../seguimientoTipos';
import { useCasoClinico } from '../useCasoClinico';

interface VistaDelCasoProps {
  paciente: PacienteDetalle;
  casoSeleccionado: CasoResumen;
  casos: CasoResumen[];
  onCambiarCaso: (id: string) => void;
}

/**
 * Espacio clínico del caso: visor a la izquierda y estado, resultado y
 * conclusión a la derecha. Los resultados nunca se apilan bajo la cuadrícula.
 */
export function VistaDelCaso({
  paciente,
  casoSeleccionado,
  casos,
  onCambiarCaso,
}: VistaDelCasoProps) {
  const clinico = useCasoClinico(casoSeleccionado.id);
  const workspace = useEstadoWorkspaceCaso({
    imagenes: clinico.imagenes,
    resultados: clinico.resultados,
    trabajoImagenId: clinico.trabajoImagenId,
    trabajoInferenciaId: clinico.trabajoInferenciaId,
    estadoTrabajo: clinico.estadoTrabajo,
    preparando: clinico.preparando,
  });
  const {
    seleccionadaId,
    setSeleccionadaId,
    seleccionarImagen,
    historialId,
    setHistorialId,
    setUltimoIntento,
    seleccionada,
    trabajoImagen,
    historial,
    resultado,
    nodulo,
    seleccionarNodulo,
    trabajoDeSeleccion,
    estadoSeleccion,
    resultadoPrevio,
    resultadoVerificado,
    contextoResultado,
  } = workspace;
  const identidadVerificada =
    !clinico.cargandoCaso && clinico.errorCaso === null && clinico.caso?.id === casoSeleccionado.id;
  const seleccionHistorial = historialId !== null && resultado?.id === historialId;
  const bloqueado =
    !identidadVerificada ||
    seguimientoActivo(clinico.estadoTrabajo) ||
    clinico.encoladoIncierto ||
    clinico.preparando ||
    clinico.subida.guardando;

  const resultadosSinVerificar = clinico.cargandoResultados || clinico.errorResultados !== null;
  const mostrarResultado =
    identidadVerificada && resultado !== null && seleccionada !== null && !clinico.errorResultados;
  const ultimoResultado = clinico.resultados[0] ?? null;
  const imagenDelUltimo = ultimoResultado
    ? clinico.imagenes.find((imagen) => imagen.id === ultimoResultado.imagen_id)
    : undefined;

  const cambiarCaso = (id: string) => {
    if (bloqueado) return;
    onCambiarCaso(id);
  };

  const iniciar = () => {
    if (!seleccionada || !clinico.puedeAnalizar || bloqueado || resultadosSinVerificar) return;
    setHistorialId(null);
    setUltimoIntento({
      imagenId: seleccionada.id,
      resultadosPrevios: historial.map((fila) => fila.id),
    });
    void clinico.analizar(seleccionada);
  };

  return (
    <div className="space-y-4">
      <InferenciaContexto
        pacienteCodigo={paciente.codigo}
        casos={casos}
        casoId={casoSeleccionado.id}
        onCambiarCaso={cambiarCaso}
        cambiarBloqueado={bloqueado}
      />
      {seleccionadaId === null && ultimoResultado && imagenDelUltimo ? (
        <AvisoUltimoResultado
          resultado={ultimoResultado}
          onSeleccionar={() => setSeleccionadaId(imagenDelUltimo.id)}
        />
      ) : null}
      {clinico.aviso && clinico.aviso !== 'Inferencia completada.' ? (
        <Callout tone="success" role="status">
          {clinico.aviso}
        </Callout>
      ) : null}
      <div className="inferencia-workspace-contenedor">
        <div className="inferencia-workspace">
          <InferenciaSeleccionImagen
            imagenes={clinico.imagenes}
            cargando={clinico.cargandoImagenes}
            error={clinico.errorImagenes}
            seleccionadaId={seleccionadaId}
            onSeleccionar={seleccionarImagen}
            vistaResultado={
              mostrarResultado && seleccionada && resultado ? (
                <ResultadoArtefactos
                  key={resultado.id}
                  inferencia={resultado}
                  imagen={seleccionada}
                  nodulo={nodulo}
                  nodulos={resultado.nodulos}
                  indiceSeleccionado={nodulo?.indice ?? null}
                  onSeleccionarIndice={seleccionarNodulo}
                  onRefrescar={clinico.cargarResultados}
                  onRefrescarImagenes={async () => {
                    await clinico.cargarImagenes();
                  }}
                />
              ) : undefined
            }
            onAbrirSubida={clinico.subida.abrir}
            onReintentar={() => void clinico.cargarImagenes()}
            onRefrescar={async () => {
              await clinico.cargarImagenes();
            }}
            subidaBloqueada={bloqueado}
            seleccionBloqueada={bloqueado}
            contexto={{ codigoCaso: casoSeleccionado.codigo, codigoPaciente: paciente.codigo }}
          />
          <WorkspacePanelCaso
            casoId={casoSeleccionado.id}
            casoCodigo={casoSeleccionado.codigo}
            imagenId={seleccionadaId}
            imagen={seleccionada}
            imagenes={clinico.imagenes}
            trabajoImagen={trabajoImagen}
            trabajoImagenId={clinico.trabajoImagenId}
            estadoTrabajo={estadoSeleccion}
            trabajoInferenciaId={trabajoDeSeleccion ? clinico.trabajoInferenciaId : null}
            resultado={mostrarResultado ? resultado : null}
            resultadoVerificado={resultadoVerificado}
            errorTrabajo={trabajoDeSeleccion ? clinico.errorTrabajo : null}
            errorConsulta={trabajoDeSeleccion ? clinico.errorConsulta : null}
            errorOperacion={
              trabajoDeSeleccion || clinico.encoladoIncierto || clinico.trabajoImagenId === null
                ? clinico.errorOperacion
                : null
            }
            encoladoIncierto={clinico.encoladoIncierto}
            errorResultados={clinico.errorResultados}
            puedeAnalizar={clinico.puedeAnalizar && !bloqueado && !resultadosSinVerificar}
            preparando={clinico.preparando}
            motivoNoAnalizar={
              clinico.motivoNoAnalizar ??
              (resultadosSinVerificar
                ? 'Comprueba los resultados antes de iniciar otro análisis.'
                : null)
            }
            bloqueado={bloqueado}
            resultadosSinVerificar={resultadosSinVerificar}
            resultados={clinico.resultados}
            cargandoResultados={clinico.cargandoResultados}
            historial={historial}
            nodulo={nodulo}
            resultadoPrevio={resultadoPrevio}
            contextoResultado={contextoResultado}
            contextoVerificado={
              identidadVerificada &&
              !clinico.errorResultados &&
              (resultadoVerificado ||
                seleccionHistorial ||
                (estadoSeleccion === null && !clinico.preparando))
            }
            onIniciar={iniciar}
            onReintentarConsulta={clinico.reintentarConsulta}
            onComprobarEstado={clinico.comprobarEstadoIncierto}
            onCargarResultado={() => void clinico.cargarResultados()}
            onSeleccionarHistorial={setHistorialId}
            onSeleccionarIndice={seleccionarNodulo}
            onRegistrada={() => void clinico.cargarResultados()}
          />
        </div>
      </div>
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
