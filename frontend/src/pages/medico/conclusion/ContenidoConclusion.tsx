import type { DecisionRegistrada } from '../../../api/decisiones';
import { Button, Callout, Spinner } from '../../../design-system';
import type { ClasificacionResultado } from '../resultadosFormato';
import { DecisionRegistradaVista } from './DecisionRegistradaVista';
import { FormularioConclusion } from './FormularioConclusion';
import { ResumenConfirmacion } from './ResumenConfirmacion';
import type {
  CategoriaConclusion,
  Errores,
  InferenciaResumen,
  Paso,
  ResultadoCorreccion,
} from './compartidos';

interface ContenidoConclusionProps {
  paso: Paso;
  puedeRegistrar: boolean;
  decision: DecisionRegistrada | null;
  conflictoConcurrente: boolean;
  errorConsulta: boolean;
  errorEnvio: boolean;
  errorCodigo: string | null;
  errorAcceso: 401 | 403 | 404 | null;
  incierto: boolean;
  inferencia: InferenciaResumen;
  resultado: ClasificacionResultado;
  etiquetaCategoria: string;
  categoria: CategoriaConclusion | '';
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  errores: Errores;
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onResultadoCorregidoChange: (resultado: ResultadoCorreccion | '') => void;
  onNotaChange: (nota: string) => void;
  onConsultar: () => void;
}

/** Cuerpo del diálogo para cada paso del flujo de conclusión. */
export function ContenidoConclusion({
  paso,
  puedeRegistrar,
  decision,
  conflictoConcurrente,
  errorConsulta,
  errorEnvio,
  errorCodigo,
  errorAcceso,
  incierto,
  inferencia,
  resultado,
  etiquetaCategoria,
  categoria,
  resultadoCorregido,
  nota,
  errores,
  onCategoriaChange,
  onResultadoCorregidoChange,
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
    return decision ? (
      <DecisionRegistradaVista
        decision={decision}
        resultado={resultado}
        conflictoConcurrente={conflictoConcurrente}
      />
    ) : null;
  }
  if (paso === 'formulario') {
    return (
      <>
        {!puedeRegistrar ? (
          <Callout tone="warning" title="No puedes registrar conclusiones" role="alert">
            No tienes permiso de escritura para registrar una conclusión o el contexto no está
            verificado. Puedes consultar las conclusiones existentes si tienes permiso de lectura.
          </Callout>
        ) : null}
        <FormularioConclusion
          inferencia={inferencia}
          resultado={resultado}
          categoria={categoria}
          resultadoCorregido={resultadoCorregido}
          nota={nota}
          errores={errores}
          onCategoriaChange={onCategoriaChange}
          onResultadoCorregidoChange={onResultadoCorregidoChange}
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
      ) : errorCodigo === 'sin_consentimiento' ? (
        <Callout tone="danger" title="No hay consentimiento vigente" role="alert">
          El caso no tiene consentimiento vigente para registrar nuevas conclusiones. No se guardó
          el borrador.
        </Callout>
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
        resultadoCorregido={resultadoCorregido}
        nota={nota}
      />
    </>
  );
}
