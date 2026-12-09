import type { TableroAdministrador } from '../../api/tablero';
import { MetricCard, MetricStrip } from '../../design-system';

const METRICAS = [
  ['pacientes', 'Pacientes'],
  ['casos', 'Casos'],
  ['imagenes', 'Imágenes'],
  ['inferencias', 'Inferencias'],
  ['usuarios', 'Usuarios'],
] as const satisfies readonly (readonly [keyof TableroAdministrador['volumen'], string])[];

const FORMATO = new Intl.NumberFormat('es-EC');

/** Banda compacta con el volumen real de la institución. */
export function TableroVolumen({ volumen }: { volumen: TableroAdministrador['volumen'] }) {
  return (
    <MetricStrip label="Volumen de datos de la institución">
      {METRICAS.map(([clave, etiqueta]) => (
        <MetricCard
          key={clave}
          label={etiqueta}
          value={FORMATO.format(volumen[clave])}
          detail="Registros acumulados"
        />
      ))}
    </MetricStrip>
  );
}
