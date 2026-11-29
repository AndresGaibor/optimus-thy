import type { TableroAdministrador } from '../../api/tablero';

const ETIQUETAS = {
  pacientes: 'Pacientes',
  casos: 'Casos',
  imagenes: 'Imágenes',
  inferencias: 'Inferencias',
  usuarios: 'Usuarios',
} as const;

const FORMATO = new Intl.NumberFormat('es-EC');

/** Banda de volumen real del tablero administrativo. */
export function TableroVolumen({ volumen }: { volumen: TableroAdministrador['volumen'] }) {
  return (
    <section aria-labelledby="volumen-titulo" className="flex flex-col gap-4">
      <h2 id="volumen-titulo" className="text-lg font-semibold">
        Volumen de datos
      </h2>
      <div className="grid grid-cols-2 divide-border rounded-card border border-border bg-surface @5xl:grid-cols-5 @5xl:divide-x">
        {Object.entries(ETIQUETAS).map(([clave, etiqueta]) => (
          <div key={clave} className="flex min-h-28 flex-col gap-3 p-5">
            <span className="text-small font-medium text-muted-foreground">{etiqueta}</span>
            <span className="text-metric tabular-nums text-foreground">
              {FORMATO.format(volumen[clave as keyof typeof volumen])}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
