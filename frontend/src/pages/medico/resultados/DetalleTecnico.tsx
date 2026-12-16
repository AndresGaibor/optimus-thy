import { ChevronDown, FileDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button, Dialog } from '../../../design-system';
import { HashCopiable } from '../../admin/HashCopiable';
import { clasificarResultado, formatearNumero, formatearSegundos } from '../resultadosFormato';
import { cajaDe, ETIQUETAS_UMBRAL, recursosDetalle, regionDe, texto } from './detalleTecnicoUtils';
import { formatearPuntuacionAuditada } from './resultadoPuntuaciones';
import { ValorCopiable } from './ValorCopiable';

interface DetalleTecnicoProps {
  inferencia: Inferencia;
  nodulo: NoduloInferencia | null;
  casoId?: string | null | undefined;
  /** Enlace u acción secundaria a la izquierda del control de detalles. */
  accionIzquierda?: ReactNode;
  /** Disponibilidad de la imagen original ya verificada por el visor. */
  recursoOriginalDisponible?: boolean | undefined;
}

/**
 * ## Cuándo usarlo
 * Para consultar identificadores completos, parámetros y disponibilidad sin ocupar la lectura clínica.
 * ## Cuándo no usarlo
 * No para mostrar URLs firmadas ni como sustituto de la identificación clínica legible.
 * ## Anatomía
 * Fila con acción opcional y disparador; abre un panel lateral con la lista técnica y copia accesible.
 * ## Accesibilidad
 * El botón usa `aria-expanded` y `aria-controls`, conserva foco visible y cada copia tiene nombre propio.
 * ## Responsive
 * La fila envuelve en anchos estrechos y los valores largos rompen línea sin desbordar.
 */
export function DetalleTecnico({
  inferencia,
  nodulo,
  casoId,
  accionIzquierda,
  recursoOriginalDisponible,
}: DetalleTecnicoProps) {
  const [abierto, setAbierto] = useState(false);
  const panelId = useId();
  const umbrales = Object.entries(inferencia.umbrales ?? {});
  const recursos = recursosDetalle(inferencia, nodulo, recursoOriginalDisponible);

  return (
    <div className="resultado-detalles">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {accionIzquierda ? <div className="min-w-0">{accionIzquierda}</div> : null}
        <Button
          variant="link"
          size="sm"
          className="h-8 px-0"
          aria-expanded={abierto}
          aria-controls={panelId}
          onClick={() => setAbierto((valor) => !valor)}
        >
          Detalles técnicos
          <ChevronDown
            aria-hidden="true"
            className={`size-4 transition-transform motion-reduce:transition-none ${
              abierto ? 'rotate-180' : ''
            }`}
          />
        </Button>
      </div>
      <Dialog
        open={abierto}
        onOpenChange={setAbierto}
        title="Detalles técnicos"
        description="Identificadores completos, parámetros y disponibilidad del análisis."
        side="right"
        bodyClassName="resultado-detalles-drawer"
      >
        <div id={panelId} className="flex flex-col gap-3">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Caso</dt>
              <dd>
                {casoId ? <ValorCopiable valor={casoId} etiqueta="ID de caso" /> : 'No disponible'}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Imagen</dt>
              <dd>
                {inferencia.imagen_id ? (
                  <ValorCopiable valor={inferencia.imagen_id} etiqueta="ID de imagen" />
                ) : (
                  'No disponible'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Inferencia</dt>
              <dd>
                <ValorCopiable valor={inferencia.id} etiqueta="ID de inferencia" />
              </dd>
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
                  : formatearPuntuacionAuditada(inferencia.confianza)}
              </dd>
            </div>
            {nodulo ? (
              <div>
                <dt className="text-muted-foreground">Puntuación de detección</dt>
                <dd>{formatearPuntuacionAuditada(nodulo.confianza)}</dd>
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
              <dt className="text-muted-foreground">Umbrales y parámetros</dt>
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
            <div>
              <dt className="text-muted-foreground">Disponibilidad de recursos</dt>
              <dd>
                {recursos
                  .map(
                    (recurso) =>
                      `${recurso.nombre}: ${recurso.disponible ? 'Disponible' : 'No disponible'}`,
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
      </Dialog>
    </div>
  );
}
