import type { DecisionRegistrada } from '../../../api/decisiones';
import { Badge, Callout } from '../../../design-system';
import { partesFechaHora } from '../resultadosFormato';
import { etiquetaDecision, type ResultadoInferencia } from './compartidos';

interface DecisionRegistradaVistaProps {
  decision: DecisionRegistrada;
  resultado: ResultadoInferencia;
}

/** Conclusión ya guardada: solo lectura, sin controles de envío. */
export function DecisionRegistradaVista({ decision, resultado }: DecisionRegistradaVistaProps) {
  const observaciones = decision.observaciones?.trim();

  return (
    <div className="flex flex-col gap-4">
      <Callout tone="info" title="Conclusión ya registrada">
        Esta inferencia ya tiene una conclusión médica; no se puede registrar otra.
      </Callout>

      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Decisión sobre el resultado de IA</dt>
          <dd>{etiquetaDecision(decision.decision)}</dd>
        </div>
        {observaciones ? (
          <div>
            <dt className="text-muted-foreground">Observaciones</dt>
            <dd className="whitespace-pre-wrap">{observaciones}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted-foreground">Fecha de registro</dt>
          <dd>{partesFechaHora(decision.creado_en).completa}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Rol del autor</dt>
          <dd>{decision.autor.rol ?? 'Sin rol registrado'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Predicción (sin cambios)</dt>
          <dd>
            <Badge tone={resultado.tono}>{resultado.texto}</Badge>
          </dd>
        </div>
      </dl>
    </div>
  );
}
