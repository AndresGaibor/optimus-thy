import type { DecisionRegistrada } from '../../../api/decisiones';
import { Button, Callout, Spinner } from '../../../design-system';
import type { ClasificacionResultado } from '../resultadosFormato';
import { DecisionRegistradaVista } from './DecisionRegistradaVista';
import { FormularioConclusion } from './FormularioConclusion';
import { ResumenConfirmacion } from './ResumenConfirmacion';
import type { CategoriaConclusion, Errores, InferenciaResumen, Paso } from './compartidos';

interface ContenidoConclusionProps {
  paso: Paso;
  puedeRegistrar: boolean;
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
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onNotaChange: (nota: string) => void;
  onConsultar: () => void;
}

/** Cuerpo del diálogo para cada paso del flujo de conclusión. */
export function ContenidoConclusion({
  paso,
  puedeRegistrar,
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
  onCategoriaChange,
  onNotaChange,
  onConsultar,
}: ContenidoConclusionProps) {
  if (paso === 'consulta') {
    return errorConsulta ? (
      <Callout tone="danger" title="No se pudo consultar la conclusión">
        {errorAcceso === 403
          ? 'No tienes permiso para realizar esta acción'
          : errorAcceso === 401
            ? 'Tu sesión ha expirado.'
            : 'No se pudo comprobar si esta inferencia ya tiene una conclusión. Reintenta y no registres una nueva hasta resolver el estado.'}
        {errorAcceso === null ? (
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={onConsultar}>
              Reintentar
            </Button>
          </div>
        ) : null}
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
      <>
        {!puedeRegistrar ? (
          <Callout tone="warning" title="No se pudo verificar el contexto clínico." role="alert">
            No se puede continuar hasta confirmar el caso y la inferencia.
          </Callout>
        ) : null}
        <FormularioConclusion
          inferencia={inferencia}
          resultado={resultado}
          categoria={categoria}
          nota={nota}
          errores={errores}
          onCategoriaChange={onCategoriaChange}
          onNotaChange={onNotaChange}
        />
      </>
    );
  }
  return (
    <>
      {errorAcceso === 403 ? (
        <>
          <Callout tone="danger" title="No tienes permiso para realizar esta acción" role="alert" />
          {incierto ? (
            <Callout tone="danger" title="No se pudo confirmar el guardado." role="alert">
              No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.
            </Callout>
          ) : null}
        </>
      ) : errorAcceso === 401 ? (
        <>
          <Callout tone="danger" title="Tu sesión ha expirado." role="alert" />
          {incierto ? (
            <Callout tone="danger" title="No se pudo confirmar el guardado." role="alert">
              No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.
            </Callout>
          ) : null}
        </>
      ) : errorAcceso === 404 ? (
        <Callout tone="danger" title="No se pudo encontrar el caso o la inferencia." role="alert" />
      ) : incierto ? (
        <Callout tone="danger" title="No se pudo confirmar el guardado." role="alert">
          No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.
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
