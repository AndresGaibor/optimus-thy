import { useEffect, useState } from 'react';
import { Callout } from '../../../design-system';
import type { CasoResumen, PacienteDetalle } from '../../../api/pacientes';
import { contextoDelResultado, type IntentoAnalisis } from './contextoDelResultado';
import { AvisoUltimoResultado } from './AvisoUltimoResultado';
import { DialogoSubida } from './DialogoSubida';
import { InferenciaContexto } from './InferenciaContexto';
import { InferenciaPreparacion } from './InferenciaPreparacion';
import { InferenciaSeleccionImagen } from './InferenciaSeleccionImagen';
import { PanelResultadoWorkspace } from './PanelResultadoWorkspace';
import { noduloSeleccionado } from './seleccionNodulo';
import { ResumenResultado } from './ResumenResultado';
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
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [historialId, setHistorialId] = useState<string | null>(null);
  const [ultimoIntento, setUltimoIntento] = useState<IntentoAnalisis | null>(null);
  const [seleccionNodulo, setSeleccionNodulo] = useState<{
    inferencia: string;
    indice: number;
  } | null>(null);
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
  const historial =
    seleccionadaId === null
      ? []
      : clinico.resultados.filter((fila) => fila.imagen_id === seleccionadaId);
  const resultado = historial.find((fila) => fila.id === historialId) ?? historial[0] ?? null;
  const nodulo = noduloSeleccionado(resultado, seleccionNodulo);
  const seleccionarNodulo = (indice: number) => {
    if (resultado) setSeleccionNodulo({ inferencia: resultado.id, indice });
  };
  // Un trabajo terminado de otra imagen no describe la selección actual.
  const trabajoDeSeleccion = seleccionadaId !== null && clinico.trabajoImagenId === seleccionadaId;
  const estadoSeleccion = trabajoDeSeleccion ? clinico.estadoTrabajo : null;
  const resultadosSinVerificar = clinico.cargandoResultados || clinico.errorResultados !== null;
  const mostrarResultado = resultado !== null && seleccionada !== null && !clinico.errorResultados;
  const { resultadoPrevio, contextoResultado } = contextoDelResultado({
    resultado,
    historial,
    ultimoIntento,
    seleccionadaId,
    estadoSeleccion,
    preparando: clinico.preparando,
  });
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
      <div className="inferencia-workspace">
        <InferenciaSeleccionImagen
          imagenes={clinico.imagenes}
          cargando={clinico.cargandoImagenes}
          error={clinico.errorImagenes}
          seleccionadaId={seleccionadaId}
          onSeleccionar={(id) => {
            setSeleccionadaId(id);
            setHistorialId(null);
          }}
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
        <aside className="inferencia-panel" aria-label="Análisis y revisión">
          <InferenciaPreparacion
            casoCodigo={casoSeleccionado.codigo}
            imagen={seleccionada}
            imagenes={clinico.imagenes}
            estadoTrabajo={estadoSeleccion}
            trabajoImagen={trabajoImagen}
            resultado={resultado}
            errorTrabajo={trabajoDeSeleccion ? clinico.errorTrabajo : null}
            errorConsulta={trabajoDeSeleccion ? clinico.errorConsulta : null}
            errorOperacion={
              trabajoDeSeleccion || clinico.encoladoIncierto || clinico.trabajoImagenId === null
                ? clinico.errorOperacion
                : null
            }
            errorResultados={clinico.errorResultados}
            puedeAnalizar={clinico.puedeAnalizar && !bloqueado && !resultadosSinVerificar}
            preparando={clinico.preparando}
            motivoNoAnalizar={
              clinico.motivoNoAnalizar ??
              (resultadosSinVerificar
                ? 'Comprueba los resultados antes de iniciar otro análisis.'
                : null)
            }
            onIniciar={iniciar}
            onReintentarConsulta={clinico.reintentarConsulta}
            onReintentarResultados={() => void clinico.cargarResultados()}
          />
          {mostrarResultado && resultado ? (
            <PanelResultadoWorkspace
              casoId={casoSeleccionado.id}
              resultado={resultado}
              historial={historial}
              nodulo={nodulo}
              bloqueado={bloqueado}
              resultadoPrevio={resultadoPrevio}
              contextoResultado={contextoResultado}
              onSeleccionarHistorial={setHistorialId}
              onSeleccionarIndice={seleccionarNodulo}
              onRegistrada={() => void clinico.cargarResultados()}
            />
          ) : (
            <ResumenResultado
              resultados={clinico.resultados}
              imagenId={seleccionadaId}
              cargando={clinico.cargandoResultados}
              error={clinico.errorResultados}
              casoId={casoSeleccionado.id}
              onReintentar={() => void clinico.cargarResultados()}
            />
          )}
        </aside>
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
