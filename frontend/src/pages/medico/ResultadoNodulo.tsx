import { FileDown } from 'lucide-react';
import type { Inferencia, NoduloInferencia } from '../../api/resultados';
import { Badge, Button, Callout, Label, Select } from '../../design-system';
import { DetalleTecnico } from './resultados/DetalleTecnico';
import {
  clasificarResultado,
  formatearProbabilidad,
  idCorto,
  partesFechaHora,
} from './resultadosFormato';
import { ResultadoProbabilidades } from './resultados/ResultadoProbabilidades';

interface ResultadoNoduloProps {
  inferencia: Inferencia;
  nodulo: NoduloInferencia | null;
  indiceSeleccionado: number | null;
  onSeleccionarIndice: (indice: number) => void;
}

function texto(valor: unknown): string {
  return valor === null || valor === undefined || valor === '' ? 'No disponible' : String(valor);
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
          Resultado de la inferencia
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={resultadoGlobal.tono}>{resultadoGlobal.texto}</Badge>
          <span className="text-sm text-muted-foreground">
            Confianza informada: {formatearProbabilidad(inferencia.confianza)}
          </span>
        </div>
        <p className="text-small text-muted-foreground">
          Código original: {texto(resultadoGlobal.codigo)} · Inferencia {idCorto(inferencia.id)} ·{' '}
          {fecha}
        </p>
      </div>

      {nodulos.length === 0 ? (
        <Callout
          tone="info"
          title={
            inferencia.resultado === 'sin_nodulo'
              ? 'Normal: sin nódulo detectado'
              : 'Sin detalles por nódulo'
          }
        >
          {inferencia.resultado === 'sin_nodulo'
            ? 'El modelo no detectó nódulos en esta imagen. No hay clasificación por nódulo.'
            : 'El modelo no informó detalles por nódulo para esta inferencia.'}
        </Callout>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="selector-nodulo">Nódulo</Label>
            <Select
              id="selector-nodulo"
              value={indiceSeleccionado === null ? '' : String(indiceSeleccionado)}
              onChange={(evento) => onSeleccionarIndice(Number(evento.currentTarget.value))}
            >
              {nodulos.map((item) => {
                const clase = clasificarResultado(item.clase);
                return (
                  <option key={item.indice} value={item.indice}>
                    Nódulo {item.indice} · {clase.texto}
                  </option>
                );
              })}
            </Select>
          </div>

          {nodulo ? (
            <>
              <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">Clasificación del nódulo</span>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={clasificacionNodulo?.tono ?? 'neutral'}>
                    {clasificacionNodulo?.texto}
                  </Badge>
                  <span className="text-small text-muted-foreground">
                    Código original: {texto(clasificacionNodulo?.codigo)}
                  </span>
                </div>
              </div>
              <ResultadoProbabilidades
                benigno={nodulo.probabilidad_benigno}
                maligno={nodulo.probabilidad_maligno}
              />
              <div className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Confianza del detector</span>
                <span className="font-medium tabular-nums">
                  {formatearProbabilidad(nodulo.confianza)}
                </span>
              </div>
              <p className="text-small text-muted-foreground">
                La clase, las probabilidades y la confianza se muestran tal como las informa el
                modelo; no se recalculan.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Selecciona un nódulo para consultar su clasificación.
            </p>
          )}
        </div>
      )}

      <DetalleTecnico inferencia={inferencia} nodulo={nodulo} />
      {nodulo?.artefactos.xml_url ? (
        <div>
          <Button asChild variant="outline">
            <a href={nodulo.artefactos.xml_url} target="_blank" rel="noreferrer" download>
              <FileDown aria-hidden="true" />
              Descargar XML del nódulo {nodulo.indice}
            </a>
          </Button>
        </div>
      ) : null}
    </aside>
  );
}
