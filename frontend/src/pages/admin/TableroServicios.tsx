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

/** Estado de los servicios que alimentan el tablero. */
export function TableroServicios({ servicios }: { servicios: TableroAdministrador['servicios'] }) {
  const operativos = servicios.filter((servicio) => servicio.estado === 'ok').length;

  return (
    <section aria-labelledby="servicios-titulo">
      <div className="rounded-card border border-border bg-surface">
        <div className="border-b border-border p-4">
          <h2 id="servicios-titulo" className="text-title text-foreground">
            Estado de los servicios
          </h2>
          {servicios.length > 0 ? (
            <p className="mt-1 text-small text-muted-foreground">
              {operativos} de {servicios.length} operativos
            </p>
          ) : null}
        </div>
        {servicios.length > 0 ? (
          <ul>
            {servicios.map((servicio) => {
              const Icono = ICONOS[servicio.nombre];
              const estado = ESTADOS[servicio.estado];
              return (
                <li
                  key={servicio.nombre}
                  className="flex min-h-14 items-center gap-3 border-b border-border px-4 last:border-b-0"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground">
                    <Icono aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-body font-medium text-foreground">
                    {ETIQUETAS_SERVICIO[servicio.nombre]}
                  </span>
                  <span
                    className={`ml-auto flex items-center gap-1.5 text-small font-medium ${estado.clase}`}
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
            No hay información de servicios disponible
          </p>
        )}
      </div>
    </section>
  );
}
