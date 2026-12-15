import type { Inferencia, NoduloInferencia } from '../../api/resultados';
import { Callout, Label, Select } from '../../design-system';
import { DetalleTecnico } from './resultados/DetalleTecnico';
import { clasificarResultado, partesFechaHora } from './resultadosFormato';
import { ResultadoProbabilidades } from './resultados/ResultadoProbabilidades';
import { formatearPuntuacion } from './resultados/resultadoPuntuaciones';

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
 * Presenta la clasificación global y las puntuaciones informadas por clase
 * para el nódulo seleccionado; no las normaliza ni las interpreta como riesgo.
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
          <span className="text-sm font-medium text-foreground">
            Clasificación del modelo: {resultadoGlobal.texto.replace(/^IA: /, '')}
          </span>
          {nodulos.length > 0 ? (
            <span className="text-sm text-muted-foreground">
              {nodulos.length} {nodulos.length === 1 ? 'nódulo detectado' : 'nódulos detectados'}
            </span>
          ) : null}
        </div>
        {inferencia.resultado !== 'sin_nodulo' ? (
          <p className="text-small text-muted-foreground">
            Puntuación de la clase global: {formatearPuntuacion(inferencia.confianza)}
          </p>
        ) : null}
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
            ? 'El modelo no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.'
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
                    Nódulo {item.indice} ·{' '}
                    {clasificarResultado(item.clase).texto.replace(/^IA: /, '')}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          {nodulo ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Clasificación del nódulo {nodulo.indice}:{' '}
                  {clasificacionNodulo?.texto.replace(/^IA: /, '')}
                </span>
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
        Salida del modelo; no es un diagnóstico ni una estimación del riesgo clínico.
      </p>
      <DetalleTecnico inferencia={inferencia} nodulo={nodulo} />
    </aside>
  );
}
