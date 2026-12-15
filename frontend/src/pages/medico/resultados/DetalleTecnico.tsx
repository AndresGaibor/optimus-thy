import { ChevronDown, FileDown } from 'lucide-react';
import { useState } from 'react';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button } from '../../../design-system';
import { HashCopiable } from '../../admin/HashCopiable';
import { clasificarResultado, formatearNumero, formatearSegundos } from '../resultadosFormato';
import { formatearPuntuacion } from './resultadoPuntuaciones';

function texto(valor: unknown): string {
  return valor === null || valor === undefined || valor === '' ? 'No disponible' : String(valor);
}

function cajaDe(nodulo: NoduloInferencia): string {
  const { x, y, w, h } = nodulo.caja;
  return `x ${texto(x)} px · y ${texto(y)} px · ancho ${texto(w)} px · alto ${texto(h)} px`;
}

function regionDe(nodulo: NoduloInferencia): string {
  const region = nodulo.region_analizada;
  if (!region) return 'No disponible';
  const { xmin, ymin, xmax, ymax } = region;
  if (
    typeof xmin !== 'number' ||
    typeof ymin !== 'number' ||
    typeof xmax !== 'number' ||
    typeof ymax !== 'number'
  ) {
    return 'No disponible';
  }
  const ancho = xmax - xmin;
  const alto = ymax - ymin;
  return `${formatearNumero(ancho)} × ${formatearNumero(alto)} px desde (${formatearNumero(xmin)}, ${formatearNumero(ymin)})`;
}

const ETIQUETAS_UMBRAL: Record<string, string> = { max_nodulos: 'Máximo de nódulos' };

interface DetalleTecnicoProps {
  inferencia: Inferencia;
  nodulo: NoduloInferencia | null;
}

/** Detalles técnicos plegables; conserva valores y coordenadas reales. */
export function DetalleTecnico({ inferencia, nodulo }: DetalleTecnicoProps) {
  const [abierto, setAbierto] = useState(false);
  const umbrales = Object.entries(inferencia.umbrales ?? {});

  return (
    <div className="resultado-detalles">
      <Button
        variant="ghost"
        className="w-full justify-between"
        aria-expanded={abierto}
        onClick={() => setAbierto((valor) => !valor)}
      >
        Detalles técnicos
        <ChevronDown
          aria-hidden="true"
          className={`size-4 transition-transform motion-reduce:transition-none ${abierto ? 'rotate-180' : ''}`}
        />
      </Button>
      {abierto ? (
        <div className="mt-3 flex flex-col gap-3">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Inferencia</dt>
              <dd className="break-all">{inferencia.id}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Clase informada por el modelo</dt>
              <dd>
                {clasificarResultado(nodulo ? nodulo.clase : inferencia.resultado).texto.replace(
                  /^IA: /,
                  '',
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Puntuación de la clase global</dt>
              <dd>
                {inferencia.resultado === 'sin_nodulo'
                  ? 'No aplica'
                  : formatearPuntuacion(inferencia.confianza)}
              </dd>
            </div>
            {nodulo ? (
              <div>
                <dt className="text-muted-foreground">Puntuación de detección</dt>
                <dd>{formatearPuntuacion(nodulo.confianza)}</dd>
                <dd className="text-caption text-muted-foreground">
                  Corresponde a confianza_detector; no es puntuación de clasificación ni riesgo
                  clínico.
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted-foreground">Dimensiones</dt>
              <dd>
                {texto(inferencia.ancho)} × {texto(inferencia.alto)} px
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Tiempo de inferencia</dt>
              <dd>{formatearSegundos(inferencia.tiempo_ms)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Versión del formato</dt>
              <dd>{texto(inferencia.version_contrato)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Versión de los modelos</dt>
              <dd>
                {inferencia.huella_modelos ? (
                  <HashCopiable
                    hash={inferencia.huella_modelos}
                    etiqueta="huella de modelos de la inferencia"
                  />
                ) : (
                  'No disponible'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Umbrales</dt>
              <dd>
                {umbrales.length === 0
                  ? 'No registrados'
                  : umbrales
                      .map(
                        ([clave, valor]) => `${ETIQUETAS_UMBRAL[clave] ?? clave}: ${texto(valor)}`,
                      )
                      .join(' · ')}
              </dd>
            </div>
            {nodulo ? (
              <>
                <div>
                  <dt className="text-muted-foreground">Caja del nódulo</dt>
                  <dd>{cajaDe(nodulo)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Región analizada</dt>
                  <dd>{regionDe(nodulo)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Área de la máscara (px)</dt>
                  <dd>{formatearNumero(nodulo.pixeles_mascara)}</dd>
                </div>
              </>
            ) : null}
          </dl>
          {nodulo?.artefactos.xml_url ? (
            <Button asChild variant="outline" size="sm" className="self-start">
              <a href={nodulo.artefactos.xml_url} target="_blank" rel="noreferrer" download>
                <FileDown aria-hidden="true" />
                Descargar XML del nódulo {nodulo.indice}
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
