import { NOMBRES_REQUERIDOS } from './modelosIA';

/**
 * Contenido que el servidor exige dentro del paquete de pesos.
 *
 * ## Cuándo usarlo
 * En el diálogo de subida de modelos, antes de los campos de identificación.
 * ## Cuándo no usarlo
 * Fuera de la administración de modelos.
 * ## Anatomía
 * Título, lista monoespaciada con los tres nombres exactos y dos notas sobre ubicación y
 * comprobación en servidor.
 * ## Accesibilidad
 * Los nombres se leen como elementos de una lista; no se simulan comprobaciones con iconos.
 * ## Responsive
 * Una columna; los nombres largos conservan su fuente monoespaciada y no desbordan.
 */
export function ContenidoPaquete() {
  return (
    <section className="rounded-card border border-border bg-surface-subtle p-3">
      <h3 className="text-sm font-semibold text-foreground">Contenido requerido</h3>
      <ul className="mt-2 grid gap-1">
        {NOMBRES_REQUERIDOS.map((nombre) => (
          <li key={nombre} className="font-mono text-small text-foreground">
            {nombre}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-small text-muted-foreground">
        Se admiten en la raíz del ZIP o dentro de <span className="font-mono">models/</span>.
      </p>
      <p className="mt-1 text-small text-muted-foreground">
        El servidor comprobará el contenido del paquete.
      </p>
    </section>
  );
}
