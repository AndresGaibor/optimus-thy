import type { TableroAdministrador } from '../../api/tablero';
import { MetricCard, MetricStrip } from '../../design-system';
import { formatearEntero } from './tablero-datos';

const METRICAS = [
  ['pacientes', 'Pacientes'],
  ['casos', 'Casos'],
  ['imagenes', 'Imágenes'],
  ['inferencias', 'Inferencias'],
  ['usuarios', 'Usuarios'],
] as const satisfies readonly (readonly [keyof TableroAdministrador['volumen'], string])[];

/** Totales acumulados de la institución; no dependen del período de actividad. */
export function TableroVolumen({ volumen }: { volumen: TableroAdministrador['volumen'] }) {
  return (
    <section aria-labelledby="tablero-totales" className="flex flex-col gap-2">
      <div>
        <h2 id="tablero-totales" className="text-title text-foreground">
          Totales institucionales
        </h2>
        <p className="text-small text-muted-foreground">
          Totales acumulados, independientes del período de actividad.
        </p>
      </div>
      <MetricStrip label="Totales institucionales">
        {METRICAS.map(([clave, etiqueta]) => (
          <MetricCard key={clave} label={etiqueta} value={formatearEntero(volumen[clave])} />
        ))}
      </MetricStrip>
    </section>
  );
}
