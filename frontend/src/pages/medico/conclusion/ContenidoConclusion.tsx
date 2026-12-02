import type { DecisionRegistrada } from '../../../api/decisiones';
import { Button, Callout, Spinner } from '../../../design-system';
import type { ClasificacionResultado } from '../resultadosFormato';
import { DecisionRegistradaVista } from './DecisionRegistradaVista';
import { FormularioConclusion } from './FormularioConclusion';
import { ResumenConfirmacion } from './ResumenConfirmacion';
import type { CategoriaConclusion, Errores, InferenciaResumen, Paso } from './compartidos';

interface ContenidoConclusionProps {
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
}

/** Cuerpo del diálogo para cada paso del flujo de conclusión. */
export function ContenidoConclusion({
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
}: ContenidoConclusionProps) {
  if (paso === 'consulta') {
    return errorConsulta ? (
      <Callout tone="danger" title="No se pudo consultar la conclusión">
        No se pudo comprobar si esta inferencia ya tiene una conclusión. Reintenta y no registres
        una nueva hasta resolver el estado.
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={onConsultar}>
            Reintentar
          </Button>
        </div>
      </Callout>
    ) : (
      <Spinner size="lg" label="Consultando la conclusión" />
    );
  }
  if (paso === 'lectura') {
    return decision ? <DecisionRegistradaVista decision={decision} resultado={resultado} /> : null;
  }
  if (paso === 'formulario') {
    return (
      <FormularioConclusion
        inferencia={inferencia}
        resultado={resultado}
        categoria={categoria}
        nota={nota}
        errores={errores}
        onCategoriaChange={onCategoriaChange}
        onNotaChange={onNotaChange}
      />
    );
  }
  return (
    <>
      {incierto ? (
        <Callout tone="danger" title="No se pudo confirmar el registro">
          No se pudo verificar si la conclusión llegó al servidor. No se reenviará automáticamente;
          al cerrar, consulta de nuevo el estado de la inferencia.
        </Callout>
      ) : errorEnvio ? (
        <Callout tone="danger" title="No se pudo registrar la conclusión">
          No se pudo guardar la conclusión. Revisa la respuesta del servidor e inténtalo de nuevo.
        </Callout>
      ) : null}
      <ResumenConfirmacion
        resultado={resultado}
        etiquetaCategoria={etiquetaCategoria}
        nota={nota}
      />
    </>
  );
}
