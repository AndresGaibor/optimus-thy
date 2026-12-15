import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import type { EstadoSeguimiento } from '../seguimientoTipos';
import { InferenciaPreparacion } from './InferenciaPreparacion';
import { PanelResultadoWorkspace } from './PanelResultadoWorkspace';
import { ResumenResultado } from './ResumenResultado';
import { DialogoNuevoAnalisis } from './DialogoNuevoAnalisis';

interface WorkspacePanelCasoProps {
  casoId: string;
  casoCodigo: string;
  imagenId: string | null;
  imagen: ImagenCaso | null;
  imagenes: ImagenCaso[];
  trabajoImagen: ImagenCaso | null;
  trabajoImagenId: string | null;
  estadoTrabajo: EstadoSeguimiento;
  trabajoInferenciaId: string | null;
  resultado: Inferencia | null;
  resultadoVerificado: boolean;
  errorTrabajo: string | null;
  errorConsulta: string | null;
  errorOperacion: string | null;
  encoladoIncierto: boolean;
  errorResultados: string | null;
  puedeAnalizar: boolean;
  preparando: boolean;
  motivoNoAnalizar: string | null;
  bloqueado: boolean;
  resultadosSinVerificar: boolean;
  resultados: Inferencia[];
  cargandoResultados: boolean;
  historial: Inferencia[];
  nodulo: NoduloInferencia | null;
  resultadoPrevio: boolean;
  contextoResultado?: string | undefined;
  contextoVerificado: boolean;
  onIniciar: () => void;
  onReintentarConsulta: () => void;
  onComprobarEstado: () => void;
  onCargarResultado: () => void;
  onSeleccionarHistorial: (id: string) => void;
  onSeleccionarIndice: (indice: number) => void;
  onRegistrada: () => void;
}

/** Workspace derecho, separado del visor para mantener pequeña la coordinación del caso. */
export function WorkspacePanelCaso(props: WorkspacePanelCasoProps) {
  const trabajoDeSeleccion = props.imagenId !== null && props.imagenId === props.trabajoImagenId;
  return (
    <aside className="inferencia-panel" aria-label="Análisis y revisión">
      <InferenciaPreparacion
        casoCodigo={props.casoCodigo}
        imagen={props.imagen}
        imagenes={props.imagenes}
        estadoTrabajo={props.estadoTrabajo}
        trabajoImagen={props.trabajoImagen}
        trabajoInferenciaId={props.trabajoInferenciaId}
        resultado={props.resultado}
        resultadoVerificado={props.resultadoVerificado}
        errorTrabajo={props.errorTrabajo}
        errorConsulta={props.errorConsulta}
        errorOperacion={props.errorOperacion}
        encoladoIncierto={props.encoladoIncierto}
        errorResultados={props.errorResultados}
        puedeAnalizar={props.puedeAnalizar}
        preparando={props.preparando}
        motivoNoAnalizar={props.motivoNoAnalizar}
        onIniciar={props.onIniciar}
        onReintentarConsulta={props.onReintentarConsulta}
        onComprobarEstado={props.onComprobarEstado}
        onReintentarResultados={props.onCargarResultado}
      />
      {props.resultado ? (
        <>
          <PanelResultadoWorkspace
            casoId={props.casoId}
            imagenId={props.resultado.imagen_id}
            resultado={props.resultado}
            historial={props.historial}
            nodulo={props.nodulo}
            bloqueado={props.bloqueado}
            contextoVerificado={props.contextoVerificado}
            resultadoPrevio={props.resultadoPrevio}
            contextoResultado={props.contextoResultado}
            onSeleccionarHistorial={props.onSeleccionarHistorial}
            onSeleccionarIndice={props.onSeleccionarIndice}
            onRegistrada={props.onRegistrada}
          />
          {!trabajoDeSeleccion ||
          props.estadoTrabajo !== 'completado' ||
          props.resultadoVerificado ? (
            <DialogoNuevoAnalisis
              bloqueado={props.bloqueado || props.resultadosSinVerificar}
              onConfirmar={props.onIniciar}
            />
          ) : null}
        </>
      ) : (
        <ResumenResultado
          resultados={props.imagen && props.contextoVerificado ? props.resultados : []}
          imagenId={props.imagenId}
          cargando={props.cargandoResultados}
          error={props.errorResultados}
          casoId={props.casoId}
          onReintentar={props.onCargarResultado}
        />
      )}
    </aside>
  );
}
