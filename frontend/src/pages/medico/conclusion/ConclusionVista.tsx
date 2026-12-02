import type { DecisionRegistrada } from '../../../api/decisiones';
import { Dialog } from '../../../design-system';
import type { ClasificacionResultado } from '../resultadosFormato';
import { ContenidoConclusion } from './ContenidoConclusion';
import { PieConclusion } from './PieConclusion';
import type { CategoriaConclusion, Errores, InferenciaResumen, Paso } from './compartidos';

interface ConclusionVistaProps {
  abierta: boolean;
  onOpenChange: (abierta: boolean) => void;
  paso: Paso;
  decision: DecisionRegistrada | null;
  errorConsulta: boolean;
  errorEnvio: boolean;
  incierto: boolean;
  inferencia: InferenciaResumen;
  resultado: ClasificacionResultado;
  etiquetaCategoria: string;
  categoria: CategoriaConclusion | '';
  nota: string;
  errores: Errores;
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onNotaChange: (nota: string) => void;
  onConsultar: () => void;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
  onCerrar: () => void;
  enviando: boolean;
}

/** Diálogo de conclusión; el estado y las acciones viven en el componente contenedor. */
export function ConclusionVista({
  abierta,
  onOpenChange,
  paso,
  decision,
  errorConsulta,
  errorEnvio,
  incierto,
  inferencia,
  resultado,
  etiquetaCategoria,
  categoria,
  nota,
  errores,
  onCategoriaChange,
  onNotaChange,
  onConsultar,
  onVolver,
  onRevisar,
  onEnviar,
  onCerrar,
  enviando,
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
      open={abierta}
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
          incierto={incierto}
          onVolver={onVolver}
          onRevisar={onRevisar}
          onEnviar={onEnviar}
          onCerrar={onCerrar}
        />
      }
    >
      <ContenidoConclusion
        paso={paso}
        decision={decision}
        errorConsulta={errorConsulta}
        errorEnvio={errorEnvio}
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
