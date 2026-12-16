import { useEffect } from 'react';
import { Callout } from '../../../design-system';
import type { CasoResumen, PacienteDetalle } from '../../../api/pacientes';
import { usePermisosSesion } from '../../../session/SessionContext';
import { contextoConclusionDesdeResultado } from './contextoConclusion';
import { useEstadoWorkspaceCaso } from './useEstadoWorkspaceCaso';
import { AvisoUltimoResultado } from './AvisoUltimoResultado';
import { DialogoSubidaCaso } from './DialogoSubidaCaso';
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
  imagenUrl?: string | null;
  onCambiarImagenUrl?: (id: string | null) => void;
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
  imagenUrl = null,
  onCambiarImagenUrl,
  onCambiarCaso,
}: VistaDelCasoProps) {
  const clinico = useCasoClinico(casoSeleccionado.id);
  const permisos = usePermisosSesion();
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
  const motivoNoAnalizar =
    clinico.motivoNoAnalizar ??
    (resultadosSinVerificar ? 'Comprueba los resultados antes de iniciar otro análisis.' : null);
  const mostrarResultado =
    identidadVerificada && resultado !== null && seleccionada !== null && !clinico.errorResultados;
  const ultimoResultado = clinico.resultados[0] ?? null;
  const imagenDelUltimo = ultimoResultado
    ? clinico.imagenes.find((imagen) => imagen.id === ultimoResultado.imagen_id)
    : undefined;

  const imagenUrlInvalida =
    imagenUrl !== null &&
    !clinico.cargandoImagenes &&
    clinico.errorImagenes === null &&
    !clinico.imagenes.some((imagen) => imagen.id === imagenUrl);
  useEffect(() => {
    if (imagenUrl === null || clinico.cargandoImagenes || clinico.errorImagenes !== null) return;
    if (clinico.imagenes.some((imagen) => imagen.id === imagenUrl)) {
      if (seleccionadaId !== imagenUrl) seleccionarImagen(imagenUrl);
    } else if (seleccionadaId !== null) {
      seleccionarImagen(null);
    }
  }, [
    imagenUrl,
    clinico.imagenes,
    clinico.cargandoImagenes,
    clinico.errorImagenes,
    seleccionadaId,
    seleccionarImagen,
  ]);

  const cambiarImagen = (id: string | null) => {
    seleccionarImagen(id);
    onCambiarImagenUrl?.(id);
  };

  const contextoConclusion = contextoConclusionDesdeResultado({
    pacienteCodigo: paciente.codigo,
    casoCodigo: casoSeleccionado.codigo,
    imagenes: clinico.imagenes,
    resultado: mostrarResultado ? resultado : null,
  });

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
        pacienteId={paciente.id}
        pacienteCodigo={paciente.codigo}
        casos={casos}
        casoId={casoSeleccionado.id}
        onCambiarCaso={cambiarCaso}
        cambiarBloqueado={bloqueado}
        contextoDisponible={identidadVerificada}
      />
      {seleccionadaId === null && ultimoResultado && imagenDelUltimo ? (
        <AvisoUltimoResultado
          resultado={ultimoResultado}
          onSeleccionar={() => setSeleccionadaId(imagenDelUltimo.id)}
        />
      ) : null}
      {imagenUrlInvalida ? (
        <Callout tone="warning" title="Ecografía solicitada no disponible" role="alert">
          La ecografía indicada no pertenece a este caso o no está disponible. Elige una ecografía
          del listado o vuelve a abrir el análisis desde la ficha del caso.
        </Callout>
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
            onSeleccionar={cambiarImagen}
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
            puedeSubir={permisos.includes('imagen.cargar')}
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
            pacienteCodigo={paciente.codigo}
            contextoConclusion={contextoConclusion}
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
            motivoNoAnalizar={motivoNoAnalizar}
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
                (estadoSeleccion === null && !clinico.preparando) ||
                (resultadoPrevio &&
                  resultado?.imagen_id === seleccionadaId &&
                  seguimientoActivo(estadoSeleccion)))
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
      <DialogoSubidaCaso subida={clinico.subida} />
    </div>
  );
}
