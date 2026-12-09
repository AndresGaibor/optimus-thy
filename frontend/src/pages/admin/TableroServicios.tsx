import { Cpu, Database, HardDrive } from 'lucide-react';
import type { TableroAdministrador } from '../../api/tablero';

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
  caido: { texto: 'Caído', clase: 'text-danger', punto: 'bg-danger' },
} as const;

/** Estado resumido de los servicios que alimentan el tablero. */
export function TableroServicios({
  servicios,
  desactualizado = false,
}: {
  servicios: TableroAdministrador['servicios'];
  desactualizado?: boolean;
}) {
  const operativos = servicios.filter((servicio) => servicio.estado === 'ok').length;

  return (
    <section
      aria-labelledby="servicios-titulo"
      className="flex h-full flex-col rounded-card border border-border bg-surface"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border p-4">
        <h2 id="servicios-titulo" className="text-title text-foreground">
          Estado del sistema
        </h2>
        <p className="text-small text-muted-foreground">
          {servicios.length ? `${operativos} de ${servicios.length} operativos` : 'Sin información'}
        </p>
      </div>
      {desactualizado ? (
        <p className="border-b border-border px-4 py-2 text-small text-muted-foreground">
          Último estado conocido; pendiente de actualización.
        </p>
      ) : null}
      {servicios.length ? (
        <ul className="divide-y divide-border">
          {servicios.map((servicio) => {
            const estado = ESTADOS[servicio.estado];
            const Icono = ICONOS[servicio.nombre];
            return (
              <li key={servicio.nombre} className="flex items-start gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-control bg-border-subtle text-muted-foreground"
                >
                  <Icono className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    {ETIQUETAS_SERVICIO[servicio.nombre]}
                  </span>
                  {servicio.estado === 'ok' ? null : (
                    <span className="mt-0.5 block text-caption text-muted-foreground">
                      {servicio.detalle ?? 'Sin detalle adicional.'}
                    </span>
                  )}
                </span>
                <span
                  className={`flex items-center gap-1.5 text-small font-medium ${estado.clase}`}
                >
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${estado.punto}`} />
                  {estado.texto}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="p-4 text-small text-muted-foreground">
          No hay información de servicios disponible.
        </p>
      )}
    </section>
  );
}
