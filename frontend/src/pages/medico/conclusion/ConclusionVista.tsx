import type { DecisionRegistrada } from '../../../api/decisiones';
import { Callout, Dialog } from '../../../design-system';
import type { ClasificacionResultado } from '../resultadosFormato';
import { ContenidoConclusion } from './ContenidoConclusion';
import { IdentificacionConclusion } from './IdentificacionConclusion';
import { PieConclusion } from './PieConclusion';
import type {
  CategoriaConclusion,
  ContextoClinicoConclusion,
  Errores,
  InferenciaResumen,
  Paso,
} from './compartidos';

interface ConclusionVistaProps {
  abierta: boolean;
  onOpenChange: (abierta: boolean) => void;
  paso: Paso;
  decision: DecisionRegistrada | null;
  errorConsulta: boolean;
  errorEnvio: boolean;
  errorAcceso: 401 | 403 | 404 | null;
  incierto: boolean;
  inferencia: InferenciaResumen;
  resultado: ClasificacionResultado;
  etiquetaCategoria: string;
  categoria: CategoriaConclusion | '';
  nota: string;
  errores: Errores;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onNotaChange: (nota: string) => void;
  onConsultar: () => void;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
  enviando: boolean;
  reintentoDisponible: boolean;
  puedeRegistrar: boolean;
}

/** Diálogo de conclusión; el estado y las acciones viven en el componente contenedor. */
export function ConclusionVista({
  abierta,
  onOpenChange,
  paso,
  decision,
  errorConsulta,
  errorEnvio,
  errorAcceso,
  incierto,
  inferencia,
  resultado,
  etiquetaCategoria,
  categoria,
  nota,
  errores,
  contextoClinico,
  onCategoriaChange,
  onNotaChange,
  onConsultar,
  onVolver,
  onRevisar,
  onEnviar,
  enviando,
  reintentoDisponible,
  puedeRegistrar,
}: ConclusionVistaProps) {
  const titulo =
    paso === 'confirmacion'
      ? 'Revisa tu conclusión'
      : paso === 'lectura'
        ? 'Conclusión registrada'
        : 'Conclusión del médico';
  const descripcion =
    paso === 'confirmacion'
      ? 'Así quedará tu conclusión antes de enviarla.'
      : paso === 'lectura'
        ? 'Ya existe una conclusión para esta inferencia; puedes consultarla, no reenviarla.'
        : paso === 'consulta'
          ? 'Comprobando si la inferencia ya tiene una conclusión registrada.'
          : 'Redacta tu criterio aparte de la predicción; la inferencia original no cambia.';

  return (
    <Dialog
      open={abierta && puedeRegistrar}
      onOpenChange={onOpenChange}
      title={titulo}
      description={descripcion}
      size="lg"
      closeDisabled={enviando}
      footer={
        <PieConclusion
          paso={paso}
          enviando={enviando}
          errorEnvio={errorEnvio}
          errorAcceso={errorAcceso}
          incierto={incierto}
          reintentoDisponible={reintentoDisponible}
          puedeRegistrar={puedeRegistrar}
          onVolver={onVolver}
          onRevisar={onRevisar}
          onEnviar={onEnviar}
        />
      }
    >
      <IdentificacionConclusion
        casoId={inferencia.caso_id}
        inferenciaId={inferencia.id}
        imagenId={inferencia.imagen_id}
        contextoClinico={contextoClinico}
        autorId={decision?.autor.id}
      />
      {!puedeRegistrar ? (
        <Callout tone="warning" title="No se pudo verificar el contexto clínico." role="alert">
          No se puede registrar una conclusión hasta confirmar el caso y la inferencia.
        </Callout>
      ) : null}
      <ContenidoConclusion
        paso={paso}
        puedeRegistrar={puedeRegistrar}
        decision={decision}
        errorConsulta={errorConsulta}
        errorEnvio={errorEnvio}
        errorAcceso={errorAcceso}
        incierto={incierto}
        inferencia={inferencia}
        resultado={resultado}
        etiquetaCategoria={etiquetaCategoria}
        categoria={categoria}
        nota={nota}
        errores={errores}
        onCategoriaChange={onCategoriaChange}
        onNotaChange={onNotaChange}
        onConsultar={onConsultar}
      />
    </Dialog>
  );
}
