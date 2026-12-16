import { CircleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Badge, Callout, Field, Radio, Select, Textarea } from '../../../design-system';
import { formatearProbabilidad, partesFechaHora } from '../resultadosFormato';
import {
  CATEGORIAS,
  NOTA_MAXIMA,
  NOTA_MINIMA,
  RESULTADOS_CORREGIDOS,
  type CategoriaConclusion,
  type Errores,
  type InferenciaResumen,
  type ResultadoCorreccion,
  type ResultadoInferencia,
} from './compartidos';

interface FormularioConclusionProps {
  inferencia: InferenciaResumen;
  resultado: ResultadoInferencia;
  categoria: CategoriaConclusion | '';
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  errores: Errores;
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onResultadoCorregidoChange: (resultado: ResultadoCorreccion | '') => void;
  onNotaChange: (nota: string) => void;
}

export function FormularioConclusion({
  inferencia,
  resultado,
  categoria,
  resultadoCorregido,
  nota,
  errores,
  onCategoriaChange,
  onResultadoCorregidoChange,
  onNotaChange,
}: FormularioConclusionProps) {
  useEffect(() => {
    let selector: string | null = null;
    if (errores.categoria) selector = '#decision-acepta';
    else if (errores.resultadoCorregido) selector = '#correccion-resultado';
    else if (errores.nota) selector = '#observaciones-conclusion';
    if (!selector) return;
    const elemento = document.querySelector<HTMLElement>(selector);
    elemento?.focus();
  }, [errores]);

  const opcionesCorreccion = RESULTADOS_CORREGIDOS.filter(
    (opcion) => opcion.valor !== resultado.codigo,
  );
  const sinNodulo = resultado.codigo === 'sin_nodulo';
  const puntuacion = sinNodulo
    ? 'No aplica (sin nódulo detectado)'
    : inferencia.confianza === null
      ? 'No disponible'
      : formatearProbabilidad(inferencia.confianza);

  return (
    <div className="flex flex-col gap-4">
      <Callout tone="info" title="La conclusión médica se registra aparte">
        La conclusión médica se registra aparte y no modifica la salida de IA.
      </Callout>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Resultado de IA</dt>
          <dd>
            <Badge tone={resultado.tono}>{resultado.texto}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Puntuación de la clase global</dt>
          <dd>{puntuacion}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Fecha del análisis</dt>
          <dd>{partesFechaHora(inferencia.creado_en).completa}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Modelo y versión</dt>
          <dd>
            {inferencia.modelo.nombre} {inferencia.modelo.version}
          </dd>
        </div>
      </dl>
      <p className="text-small text-muted-foreground">
        {sinNodulo
          ? 'La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.'
          : 'La puntuación no es riesgo clínico ni confianza del detector.'}
      </p>

      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={errores.categoria ? 'decision-conclusion-error' : undefined}
      >
        <legend className="text-sm font-medium leading-none text-foreground">
          Decisión sobre el resultado de IA
          <span aria-hidden="true" className="ml-0.5 text-danger">
            *
          </span>
        </legend>
        <div
          className="grid gap-2"
          role="radiogroup"
          aria-label="Decisión sobre el resultado de IA"
        >
          {CATEGORIAS.map((opcion) => (
            <label
              key={opcion.valor}
              htmlFor={`decision-${opcion.valor}`}
              className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-surface p-2.5 text-sm text-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
            >
              <Radio
                id={`decision-${opcion.valor}`}
                name="decision-conclusion"
                value={opcion.valor}
                checked={categoria === opcion.valor}
                aria-invalid={errores.categoria ? true : undefined}
                aria-describedby={errores.categoria ? 'decision-conclusion-error' : undefined}
                onChange={() => onCategoriaChange(opcion.valor)}
              />
              <span>{opcion.etiqueta}</span>
            </label>
          ))}
        </div>
        {errores.categoria ? (
          <p
            id="decision-conclusion-error"
            className="flex items-start gap-1.5 text-sm font-medium text-danger"
          >
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{errores.categoria}</span>
          </p>
        ) : null}
      </fieldset>

      {categoria === 'corrige' ? (
        <Field
          label="Clasificación corregida por el profesional"
          required
          error={errores.resultadoCorregido}
          hint="Debe ser distinta de la clasificación original de IA."
        >
          <Select
            id="correccion-resultado"
            value={resultadoCorregido}
            onChange={(event) =>
              onResultadoCorregidoChange(event.currentTarget.value as ResultadoCorreccion | '')
            }
          >
            <option value="">Selecciona una clasificación</option>
            {opcionesCorreccion.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Field
        label="Observaciones clínicas"
        required
        hint={`Mínimo ${NOTA_MINIMA} caracteres. Describe tu criterio clínico.`}
        error={errores.nota}
      >
        <Textarea
          id="observaciones-conclusion"
          className="min-h-32"
          value={nota}
          maxLength={NOTA_MAXIMA}
          onChange={(event) => onNotaChange(event.currentTarget.value)}
        />
      </Field>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {nota.length} / {NOTA_MAXIMA} caracteres
      </p>

      <p className="text-sm text-muted-foreground">
        La fecha y el autor se asignan en el servidor al guardar.
      </p>
    </div>
  );
}
