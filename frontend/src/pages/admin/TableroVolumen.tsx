import type { TableroAdministrador } from '../../api/tablero';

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
    <section aria-labelledby="volumen-titulo" className="rounded-card border border-border bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-2 p-4">
        <h2 id="volumen-titulo" className="text-title text-foreground">
          Volumen de datos
        </h2>
        <p className="text-small text-muted-foreground">Registros de la institución</p>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-3 xl:grid-cols-5">
        {METRICAS.map(([clave, etiqueta]) => (
          <div key={clave} className="bg-surface p-4">
            <dt className="text-small font-medium text-muted-foreground">{etiqueta}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {FORMATO.format(volumen[clave])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
