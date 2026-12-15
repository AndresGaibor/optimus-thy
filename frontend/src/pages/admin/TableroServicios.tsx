import { Cpu, Database, HardDrive } from 'lucide-react';
import type { TableroAdministrador } from '../../api/tablero';
import { instanteEnZona } from './tablero-datos';

const ETIQUETAS_SERVICIO = {
  base_datos: 'Base de datos',
  servicio_ia: 'Servicio de IA',
  almacenamiento: 'Almacenamiento',
} as const;

const ICONOS = {
  base_datos: Database,
  servicio_ia: Cpu,
  almacenamiento: HardDrive,
} as const;

const ESTADOS = {
  ok: { texto: 'Operativo', clase: 'text-success', punto: 'bg-success' },
  degradado: { texto: 'Degradado', clase: 'text-warning', punto: 'bg-warning' },
  caido: { texto: 'No disponible', clase: 'text-danger', punto: 'bg-danger' },
} as const;

const SIN_INFORMACION = {
  texto: 'Sin información',
  clase: 'text-muted-foreground',
  punto: 'bg-muted-foreground',
};

export interface TableroServiciosProps {
  servicios: TableroAdministrador['servicios'];
  /** Instante de la comprobación real; `null` si el backend no la informa. */
  comprobadoEn: string | null;
  zonaHoraria: string;
  /** La última actualización falló: el estado mostrado es el último conocido. */
  ultimoConocido?: boolean;
}

/**
 * Salud actual de los servicios; es una comprobación puntual, no un histórico, y no
 * cambia al elegir otro período de actividad.
 */
export function TableroServicios({
  servicios,
  comprobadoEn,
  zonaHoraria,
  ultimoConocido = false,
}: TableroServiciosProps) {
  const hora = instanteEnZona(comprobadoEn, zonaHoraria);
  return (
    <section
      aria-labelledby="tablero-servicios"
      className="rounded-panel border border-border bg-surface shadow-xs"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border-subtle px-4 py-3">
        <h2 id="tablero-servicios" className="text-title text-foreground">
          Estado de los servicios
        </h2>
        <p className="text-small text-muted-foreground">
          {ultimoConocido ? 'Último estado conocido' : null}
          {ultimoConocido && hora ? ' · ' : null}
          {hora ? `Última comprobación: ${hora}` : null}
        </p>
      </header>
      {servicios.length ? (
        <ul className="grid gap-px @3xl:grid-cols-3">
          {servicios.map((servicio) => {
            const conocido = servicio.nombre in ETIQUETAS_SERVICIO;
            const estado = ESTADOS[servicio.estado] ?? SIN_INFORMACION;
            const Icono = conocido ? ICONOS[servicio.nombre] : Database;
            return (
              <li key={servicio.nombre} className="flex items-start gap-3 px-4 py-3">
                <Icono
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {conocido ? ETIQUETAS_SERVICIO[servicio.nombre] : 'Servicio no reconocido'}
                  </p>
                  <p className={`flex items-center gap-1.5 text-small font-medium ${estado.clase}`}>
                    <span aria-hidden="true" className={`size-1.5 rounded-full ${estado.punto}`} />
                    {estado.texto}
                  </p>
                  {servicio.detalle && servicio.estado !== 'ok' ? (
                    <p className="mt-0.5 text-caption text-muted-foreground">{servicio.detalle}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-3 text-small text-muted-foreground">
          No hay información de los servicios.
        </p>
      )}
    </section>
  );
}
