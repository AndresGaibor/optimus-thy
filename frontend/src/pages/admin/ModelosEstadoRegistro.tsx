import { Badge } from '../../design-system';
import type { ModeloIA } from '../../api/modelos';
import { versionMostrada } from './modelosIA';

/** Estado real del servicio de IA leído del tablero; `null` mientras consulta. */
export type EstadoServicioIA =
  { estado: 'ok' | 'degradado' | 'caido'; detalle?: string } | null | 'error';

const ESTADO_SERVICIO = {
  ok: { texto: 'Operativo', tono: 'success' },
  degradado: { texto: 'Degradado', tono: 'warning' },
  caido: { texto: 'Caído', tono: 'danger' },
} as const;

/**
 * Franja que separa la versión registrada activa del estado real del servicio de IA.
 *
 * ## Cuándo usarlo
 * En la cabecera de `/administrador/modelos`, cuando hay modelos cargados o en consulta.
 * ## Cuándo no usarlo
 * No sustituye al detalle de una versión ni al panel de versiones.
 * ## Anatomía
 * Dos textos en línea: la versión registrada activa y el estado del servicio de IA con su badge.
 * ## Accesibilidad
 * El estado se comunica con texto además del color del badge.
 * ## Responsive
 * La franja se reordena en varias líneas cuando el ancho es menor.
 */
export function ModelosEstadoRegistro({
  activos,
  servicioIA,
}: {
  activos: ModeloIA[];
  servicioIA: EstadoServicioIA;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-card border border-border bg-surface px-4 py-3">
      <p className="text-small text-muted-foreground">
        Versión registrada activa:{' '}
        <span className="font-medium text-foreground">
          {activos.length === 1
            ? `${activos[0]!.nombre} ${versionMostrada(activos[0]!.version)}`
            : activos.length === 0
              ? 'ninguna'
              : 'estado inconsistente'}
        </span>
      </p>
      <p className="flex items-center gap-2 text-small text-muted-foreground">
        Servicio de IA:
        {servicioIA === null ? (
          <span>consultando…</span>
        ) : servicioIA === 'error' ? (
          <span>disponibilidad sin verificar</span>
        ) : (
          <Badge tone={ESTADO_SERVICIO[servicioIA.estado].tono}>
            {ESTADO_SERVICIO[servicioIA.estado].texto}
          </Badge>
        )}
      </p>
      {servicioIA && servicioIA !== 'error' && servicioIA.detalle ? (
        <p className="w-full text-small text-warning">{servicioIA.detalle}</p>
      ) : null}
    </div>
  );
}
