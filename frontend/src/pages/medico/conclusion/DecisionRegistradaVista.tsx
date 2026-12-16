import type { DecisionRegistrada } from '../../../api/decisiones';
import { Badge, Callout } from '../../../design-system';
import { partesFechaHora } from '../resultadosFormato';
import {
  etiquetaDecision,
  etiquetaResultadoCorregido,
  type ResultadoInferencia,
} from './compartidos';

interface DecisionRegistradaVistaProps {
  decision: DecisionRegistrada;
  resultado: ResultadoInferencia;
  conflictoConcurrente?: boolean;
}

/** Conclusión ya guardada: solo lectura, sin controles de envío. */
export function DecisionRegistradaVista({
  decision,
  resultado,
  conflictoConcurrente = false,
}: DecisionRegistradaVistaProps) {
  const observaciones = decision.observaciones?.trim();
  const corregido = decision.resultado_corregido;

  return (
    <div className="flex flex-col gap-4">
      {conflictoConcurrente ? (
        <Callout tone="warning" title="Otra conclusión ya estaba registrada">
          Mientras se enviaba tu borrador se registró otra conclusión para esta inferencia. Se
          muestra la decisión registrada, sin atribuirla a tu envío ni sobrescribirla.
        </Callout>
      ) : null}
      <Callout tone="info" title="Conclusión ya registrada">
        Esta inferencia ya tiene una conclusión médica; no se puede registrar otra.
      </Callout>

      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Decisión sobre el resultado de IA</dt>
          <dd>{etiquetaDecision(decision.decision)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Resultado original de IA</dt>
          <dd>
            <Badge tone={resultado.tono}>{resultado.texto}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Clasificación corregida por el profesional</dt>
          <dd>{etiquetaResultadoCorregido(corregido)}</dd>
        </div>
        {observaciones ? (
          <div>
            <dt className="text-muted-foreground">Observaciones clínicas</dt>
            <dd className="whitespace-pre-wrap break-words">{observaciones}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted-foreground">Fecha de registro</dt>
          <dd>{partesFechaHora(decision.creado_en).completa}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Rol efectivo del autor</dt>
          <dd>{decision.autor.rol ?? 'Sin rol registrado'}</dd>
        </div>
      </dl>
    </div>
  );
}
