import type { Inferencia, NoduloInferencia } from '../../api/resultados';
import { Badge, Callout, Label, Select } from '../../design-system';
import { DetalleTecnico } from './resultados/DetalleTecnico';
import { clasificarResultado, etiquetaPrediccion, partesFechaHora } from './resultadosFormato';
import { ResultadoProbabilidades } from './resultados/ResultadoProbabilidades';

interface ResultadoNoduloProps {
  inferencia: Inferencia;
  titulo?: string | undefined;
  contexto?: string | undefined;
  nodulo: NoduloInferencia | null;
  indiceSeleccionado: number | null;
  onSeleccionarIndice: (indice: number) => void;
}

/**
 * Inspector clínico del resultado de la inferencia.
 *
 * Presenta la predicción global del modelo y, cuando existe, la clasificación
 * del nódulo seleccionado. Las probabilidades son las informadas y nunca se
 * recalculan a partir de la clase.
 */
export function ResultadoNodulo({
  inferencia,
  titulo = 'Resultado de IA',
  contexto,
  nodulo,
  indiceSeleccionado,
  onSeleccionarIndice,
}: ResultadoNoduloProps) {
  const resultadoGlobal = clasificarResultado(inferencia.resultado);
  const fecha = partesFechaHora(inferencia.creado_en).completa;
  const nodulos = inferencia.nodulos;
  const clasificacionNodulo = nodulo ? clasificarResultado(nodulo.clase) : null;

  return (
    <aside className="resultado-inspector" aria-labelledby="resultado-clinico">
      <div className="flex flex-col gap-2">
        <h3 id="resultado-clinico" className="text-lg font-semibold text-foreground">
          {titulo}
        </h3>
        {contexto ? <p className="text-small text-muted-foreground">{contexto}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={resultadoGlobal.tono}>{etiquetaPrediccion(inferencia.resultado)}</Badge>
          <span className="text-sm text-muted-foreground">
            {nodulos.length === 0
              ? 'Ningún nódulo detectado'
              : `${nodulos.length} ${nodulos.length === 1 ? 'nódulo detectado' : 'nódulos detectados'}`}
          </span>
        </div>
        <p className="text-small text-muted-foreground">{fecha}</p>
      </div>

      {nodulos.length === 0 ? (
        <Callout
          tone="info"
          title={
            inferencia.resultado === 'sin_nodulo'
              ? 'Sin nódulos detectados'
              : 'Sin detalles por nódulo'
          }
        >
          {inferencia.resultado === 'sin_nodulo'
            ? 'El modelo no detectó nódulos en esta imagen; no hay clasificación por nódulo. Esto no confirma ausencia de enfermedad.'
            : 'El modelo no informó detalles por nódulo para esta inferencia.'}
        </Callout>
      ) : (
        <div className="flex flex-col gap-4">
          {nodulos.length > 1 ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="selector-nodulo">Nódulo</Label>
              <Select
                id="selector-nodulo"
                value={indiceSeleccionado === null ? '' : String(indiceSeleccionado)}
                onChange={(evento) => onSeleccionarIndice(Number(evento.currentTarget.value))}
              >
                {nodulos.map((item) => (
                  <option key={item.indice} value={item.indice}>
                    Nódulo {item.indice} · {clasificarResultado(item.clase).texto}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          {nodulo ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Nódulo {nodulo.indice}</span>
                <Badge tone={clasificacionNodulo?.tono ?? 'neutral'}>
                  {clasificacionNodulo?.texto}
                </Badge>
              </div>
              <ResultadoProbabilidades
                benigno={nodulo.probabilidad_benigno}
                maligno={nodulo.probabilidad_maligno}
              />
            </>
          ) : null}
        </div>
      )}

      <p className="text-caption text-muted-foreground">
        Puntuaciones del modelo, no riesgo clínico.
        <span className="block">
          Apoyo a la revisión profesional; no constituye un diagnóstico.
        </span>
      </p>
      <DetalleTecnico inferencia={inferencia} nodulo={nodulo} />
    </aside>
  );
}
