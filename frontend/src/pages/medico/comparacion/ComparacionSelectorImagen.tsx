import { Badge, Button, cn } from '../../../design-system';
import { idCorto } from '../resultadosFormato';
import { VEREDICTOS, type FiltroVeredicto, type GrupoImagen } from './agrupacion';

const FILTROS: Array<{ valor: FiltroVeredicto; etiqueta: string }> = [
  { valor: 'todas', etiqueta: 'Todas las imágenes' },
  { valor: 'difieren', etiqueta: 'Solo discrepancias' },
  { valor: 'coinciden', etiqueta: 'Solo coincidencias' },
  { valor: 'sin_comparacion', etiqueta: 'Sin comparación' },
];

interface ComparacionSelectorImagenProps {
  /** Grupos que pasan el filtro local; el filtro nunca se envía al servidor. */
  grupos: GrupoImagen[];
  filtro: FiltroVeredicto;
  onFiltro: (filtro: FiltroVeredicto) => void;
  /** Clave `casoId::imagenId` del grupo que se muestra en el detalle. */
  seleccion: string | null;
  onSeleccionar: (clave: string) => void;
  /** Explica en texto visible por qué cambió la selección al aplicar un filtro. */
  avisoSeleccion?: string | null;
}

function versionesTexto(cantidad: number): string {
  return `${cantidad} ${cantidad === 1 ? 'versión' : 'versiones'}`;
}

/**
 * Panel de selección de imágenes comparables, con filtros locales por veredicto.
 *
 * ## Cuándo usarlo
 * Junto al detalle de comparación para elegir qué imagen y caso se están contrastando.
 * ## Cuándo no usarlo
 * No usarlo como tabla de resultados ni para filtrar consultas del servidor; la lista describe
 * únicamente los grupos ya recibidos.
 * ## Anatomía
 * - Encabezado «Imágenes» con la cantidad visible, cuatro botones de filtro y una lista
 *   desplazable de botones con imagen, paciente, número de versiones y estado.
 * ## Accesibilidad
 * Los botones de filtro exponen `aria-pressed`; cada imagen es un botón con nombre accesible que
 * incluye imagen, paciente, versiones y estado. La lista vive en una región nombrada y el estado
 * seleccionado no depende solo del color.
 * ## Responsive
 * En móvil la lista usa filas más compactas y los filtros se envuelven; desde `sm` las filas
 * alcanzan 88 px y la lista conserva su desplazamiento vertical local.
 */
export function ComparacionSelectorImagen({
  grupos,
  filtro,
  onFiltro,
  seleccion,
  onSeleccionar,
  avisoSeleccion,
}: ComparacionSelectorImagenProps) {
  return (
    <section
      aria-labelledby="comparacion-imagenes"
      className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="comparacion-imagenes" className="text-title font-semibold text-foreground">
          Imágenes
        </h2>
        <span aria-live="polite" className="text-small text-muted-foreground">
          {grupos.length} {grupos.length === 1 ? 'imagen' : 'imágenes'}
        </span>
      </div>

      <div role="group" aria-label="Filtrar imágenes" className="flex flex-wrap gap-2">
        {FILTROS.map((opcion) => {
          const activo = filtro === opcion.valor;
          return (
            <Button
              key={opcion.valor}
              type="button"
              size="sm"
              variant={activo ? 'secondary' : 'outline'}
              aria-pressed={activo}
              onClick={() => onFiltro(opcion.valor)}
            >
              {opcion.etiqueta}
            </Button>
          );
        })}
      </div>

      {avisoSeleccion ? (
        <p role="status" className="text-small text-muted-foreground">
          {avisoSeleccion}
        </p>
      ) : null}

      <div
        role="region"
        aria-label="Imágenes para comparar"
        className="overflow-hidden rounded-card border border-border"
      >
        <ul className="max-h-96 divide-y divide-border overflow-y-auto">
          {grupos.length === 0 ? (
            <li className="p-4 text-small text-muted-foreground">
              No hay imágenes que cumplan el filtro seleccionado.
            </li>
          ) : (
            grupos.map((grupo) => {
              const estado = VEREDICTOS[grupo.veredicto];
              const activo = grupo.clave === seleccion;
              return (
                <li key={grupo.clave}>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-pressed={activo}
                    onClick={() => onSeleccionar(grupo.clave)}
                    className={cn(
                      'flex min-h-20 w-full flex-col gap-1 rounded-none px-3 py-2 sm:min-h-22',
                      activo ? 'bg-border-subtle' : null,
                    )}
                  >
                    <span className="flex w-full min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-left font-medium text-foreground">
                        Imagen {idCorto(grupo.imagenId)}
                      </span>
                      <Badge tone={estado.tono}>{estado.texto}</Badge>
                    </span>
                    <span className="w-full whitespace-normal text-left text-small text-muted-foreground">
                      Paciente {grupo.pacienteCodigo} · {versionesTexto(grupo.versiones)}
                      {grupo.conflicto ? (
                        <>
                          {' · '}
                          <span className="text-warning">Imagen presente en más de un caso</span>
                        </>
                      ) : null}
                    </span>
                  </Button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </section>
  );
}
