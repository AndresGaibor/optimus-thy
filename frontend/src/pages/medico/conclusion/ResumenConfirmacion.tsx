import { Badge, Callout } from '../../../design-system';
import {
  etiquetaResultadoCorregido,
  type ResultadoCorreccion,
  type ResultadoInferencia,
} from './compartidos';

interface ResumenConfirmacionProps {
  resultado: ResultadoInferencia;
  etiquetaCategoria: string;
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
}

export function ResumenConfirmacion({
  resultado,
  etiquetaCategoria,
  resultadoCorregido,
  nota,
}: ResumenConfirmacionProps) {
  return (
    <div className="flex flex-col gap-4">
      <Callout tone="info" title="Se registrará como tu conclusión">
        La inferencia original no cambia; la conclusión se guarda con tu usuario y la fecha del
        servidor.
      </Callout>

      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Decisión sobre el resultado de IA</dt>
          <dd>{etiquetaCategoria}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Resultado original de IA</dt>
          <dd>
            <Badge tone={resultado.tono}>{resultado.texto}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Clasificación corregida por el profesional</dt>
          <dd>{etiquetaResultadoCorregido(resultadoCorregido || null)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Observaciones clínicas</dt>
          <dd className="whitespace-pre-wrap break-words">{nota.trim()}</dd>
        </div>
      </dl>
      <Callout tone="warning" title="Conclusión definitiva desde esta pantalla" role="status">
        Una vez registrada, esta conclusión no se puede reemplazar desde esta pantalla. La fecha y
        el autor se asignan en el servidor al guardar.
      </Callout>
    </div>
  );
}
