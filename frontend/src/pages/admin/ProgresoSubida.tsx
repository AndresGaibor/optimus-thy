import type { EtapaSubida, ProgresoServidor } from '../../api/modelos';
import { Progress, Spinner } from '../../design-system';
import { tamanoEnMiB } from './modelosIA';

interface ProgresoSubidaProps {
  etapa: EtapaSubida;
  fraccion: number;
  bytes: number;
  total: number;
  progresoServidor?: ProgresoServidor | null;
}

/**
 * Estado operativo de una subida por trozos.
 *
 * ## Cuándo usarlo
 * En el diálogo de subida, desde que se inicia el paquete hasta que el servidor responde.
 * ## Cuándo no usarlo
 * Para operaciones sin transferencia ni para estimaciones de tiempo.
 * ## Anatomía
 * Barra indeterminada al preparar, barra con porcentaje real al transferir y giro con texto al
 * procesar; siempre una nota para mantener la pantalla abierta.
 * ## Accesibilidad
 * La barra tiene `role="progressbar"` con su valor; el texto del estado se anuncia en una región
 * `aria-live="polite"`.
 * ## Responsive
 * Ocupa el ancho del diálogo y el texto envuelve sin desbordar en 360 px.
 */
export function ProgresoSubida({
  etapa,
  fraccion,
  bytes,
  total,
  progresoServidor,
}: ProgresoSubidaProps) {
  const porcentaje = Math.round(fraccion * 100);
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      {etapa === 'preparando' ? (
        <>
          <Progress label="Preparando subida del paquete" />
          <p className="text-sm text-muted-foreground">Preparando subida…</p>
        </>
      ) : null}

      {etapa === 'transfiriendo' ? (
        <>
          <Progress label="Transferencia del paquete" value={porcentaje} />
          <p className="text-sm text-muted-foreground">
            {porcentaje} % · {tamanoEnMiB(bytes)} de {tamanoEnMiB(total)}
          </p>
        </>
      ) : null}

      {etapa === 'procesando' ? (
        <div className="flex items-center gap-2">
          <Spinner size="sm" label="Procesando el paquete" />
          <div>
            <p className="text-sm font-medium text-foreground">
              Procesando y validando el paquete…
            </p>
            <p className="text-small text-muted-foreground">El archivo ya se transfirió.</p>
          </div>
        </div>
      ) : null}

      {etapa === 'procesando' && progresoServidor ? (
        <>
          <Progress label="Procesamiento del paquete" value={progresoServidor.porcentaje} />
          <p className="text-sm text-muted-foreground">
            {progresoServidor.porcentaje} % · {progresoServidor.detalle}
          </p>
        </>
      ) : null}

      <p className="text-small text-muted-foreground">
        Mantén la pantalla abierta hasta que termine.
      </p>
    </div>
  );
}
