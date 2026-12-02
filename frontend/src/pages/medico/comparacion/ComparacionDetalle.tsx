import { Link } from 'react-router-dom';
import { Badge, Button, Callout } from '../../../design-system';
import { formatearFechaHora } from '../resultadosFormato';
import { ComparacionMatriz } from './ComparacionMatriz';
import { VEREDICTOS, type GrupoImagen } from './agrupacion';

interface ComparacionDetalleProps {
  grupo: GrupoImagen;
}

/**
 * Detalle del grupo seleccionado: encabezado identificativo y matriz de inferencias.
 *
 * ## Cuándo usarlo
 * Como panel flexible junto al selector para revisar una única imagen de un caso.
 * ## Cuándo no usarlo
 * No usarlo para listar varios grupos a la vez ni para emitir una conclusión clínica.
 * ## Anatomía
 * - Encabezado con imagen, paciente, caso, estado y acción «Abrir caso».
 * - Detalle del veredicto, aviso de conflicto cuando aplica, matriz transpuesta y nota de máximos.
 * ## Accesibilidad
 * La sección se nombra con el encabezado de la imagen; el estado se comunica con texto y badge.
 * «Abrir caso» es un enlace real; la matriz conserva su región desplazable y sus encabezados.
 * ## Responsive
 * El encabezado se envuelve en pantallas estrechas; la matriz desplaza solo dentro de su región
 * y el panel mantiene `min-w-0` para no ensanchar la página.
 */
export function ComparacionDetalle({ grupo }: ComparacionDetalleProps) {
  const estado = VEREDICTOS[grupo.veredicto];

  return (
    <section
      aria-labelledby="comparacion-detalle"
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="comparacion-detalle" className="text-title font-semibold text-foreground">
              Imagen {grupo.imagenId}
            </h2>
            <Badge tone={estado.tono}>{estado.texto}</Badge>
          </div>
          <p className="text-small text-muted-foreground">
            Paciente {grupo.pacienteCodigo} · Caso {grupo.casoCodigo} ·{' '}
            {formatearFechaHora(grupo.creadoEn)}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={`/medico/casos/${encodeURIComponent(grupo.casoId)}`}>Abrir caso</Link>
        </Button>
      </div>

      <p className="text-small text-muted-foreground">{estado.detalle}</p>

      {grupo.conflicto ? (
        <Callout tone="warning" title="Imagen compartida entre casos">
          Esta imagen aparece en más de un caso; cada caso se compara por separado para no mezclar
          sus inferencias.
        </Callout>
      ) : null}

      <ComparacionMatriz grupo={grupo} />

      <p className="text-small text-muted-foreground">
        Los máximos pueden corresponder a nódulos diferentes y no representan una distribución
        conjunta de probabilidades.
      </p>
    </section>
  );
}
