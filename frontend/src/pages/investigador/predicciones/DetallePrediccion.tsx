import type { PrediccionAuditada } from '../../../api/predicciones';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { Button } from '../../../design-system/components/atoms/Button';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { Dialog, DialogClose } from '../../../design-system/components/organisms/Dialog';
import { fechaHora } from '../../../lib/fecha';
import { versionMostrada } from '../../../lib/modelo';
import {
  descripcionDiferencia,
  etiquetaDiferencia,
  etiquetaResultado,
  lanzadorDe,
  referenciaDe,
  SIN_DATO,
} from './compartidos';

export interface DetallePrediccionProps {
  prediccion: PrediccionAuditada | null;
  onCerrar: () => void;
}

/** Drawer con la predicción, la referencia registrada y su diferencia. */
export function DetallePrediccion({ prediccion, onCerrar }: DetallePrediccionProps) {
  const resultado = prediccion ? etiquetaResultado(prediccion.resultado) : null;
  const diferencia = prediccion
    ? etiquetaDiferencia(prediccion.diferencia, prediccion.referencia_clinica?.decision)
    : null;
  const referencia = prediccion?.referencia_clinica ?? null;

  return (
    <Dialog
      open={prediccion !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      side="right"
      title="Detalle de la predicción"
      description={prediccion ? `Caso ${prediccion.caso_codigo}` : undefined}
      footer={
        <DialogClose asChild>
          <Button variant="secondary">Cerrar</Button>
        </DialogClose>
      }
    >
      {prediccion && resultado && diferencia ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={resultado.tono}>{resultado.texto}</Badge>
            <Badge tone={diferencia.tono}>{diferencia.texto}</Badge>
            {prediccion.confianza === null ? null : (
              <span className="text-sm text-muted-foreground tabular-nums">
                Puntuación {Math.round(prediccion.confianza * 100)} %
              </span>
            )}
          </div>

          <section aria-labelledby="detalle-prediccion">
            <h3 id="detalle-prediccion" className="text-sm font-semibold text-foreground">
              Predicción del modelo
            </h3>
            <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Resultado</dt>
                <dd>{resultado.texto}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Modelo</dt>
                <dd>
                  {prediccion.modelo.nombre} {versionMostrada(prediccion.modelo.version)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Fecha de la inferencia</dt>
                <dd className="tabular-nums">{fechaHora(prediccion.creado_en) ?? SIN_DATO}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Lanzada por</dt>
                <dd>{lanzadorDe(prediccion)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="detalle-referencia">
            <h3 id="detalle-referencia" className="text-sm font-semibold text-foreground">
              Referencia registrada
            </h3>
            {referencia ? (
              <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Decisión médica</dt>
                  <dd>{referenciaDe(prediccion)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Registrada el</dt>
                  <dd className="tabular-nums">{fechaHora(referencia.creado_en) ?? SIN_DATO}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Sin referencia registrada.</p>
            )}
          </section>

          <section aria-labelledby="detalle-diferencia">
            <h3 id="detalle-diferencia" className="text-sm font-semibold text-foreground">
              Comparación con la decisión médica
            </h3>
            <div className="mt-2 flex flex-col gap-2">
              <Badge tone={diferencia.tono}>{diferencia.texto}</Badge>
              <p className="text-sm text-muted-foreground">
                {descripcionDiferencia(prediccion.diferencia, referencia?.decision)}
              </p>
            </div>
          </section>

          <section aria-labelledby="detalle-trazabilidad">
            <h3 id="detalle-trazabilidad" className="text-sm font-semibold text-foreground">
              Trazabilidad
            </h3>
            <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Paciente (seudónimo)</dt>
                <dd className="font-mono text-xs">{prediccion.paciente_codigo}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Caso</dt>
                <dd className="font-mono text-xs">{prediccion.caso_codigo}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Huella de la imagen (SHA-256)</dt>
                <dd className="break-all font-mono text-xs">{prediccion.imagen.hash_sha256}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Huella de pesos (SHA-256)</dt>
                <dd className="break-all font-mono text-xs">{prediccion.modelo.hash_pesos}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Versión del modelo</dt>
                <dd className="font-mono text-xs">{prediccion.modelo.version}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Inferencia</dt>
                <dd className="break-all font-mono text-xs">{prediccion.id}</dd>
              </div>
            </dl>
          </section>

          <Callout tone="info" title="Alcance">
            La referencia es la decisión médica registrada; no modifica la predicción ni se usa aquí
            como un estándar diagnóstico independiente.
          </Callout>
        </div>
      ) : null}
    </Dialog>
  );
}
