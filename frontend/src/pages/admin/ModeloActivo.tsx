import { Cpu } from 'lucide-react';
import type { ModeloIA } from '../../api/modelos';
import { Callout, StatusBadge } from '../../design-system';
import { HashCopiable } from './HashCopiable';
import { fechaDeRegistro, versionMostrada } from './modelosIA';

interface ModeloActivoProps {
  /** Modelos marcados como activos en la última respuesta del listado. */
  activos: ModeloIA[];
  /** Indica si existen versiones registradas que se puedan activar. */
  hayVersiones: boolean;
}

/**
 * Superficie del modelo activo con su registro y el hash de los pesos.
 *
 * ## Cuándo usarlo
 * En la página de Modelos de IA, como única superficie destacada antes del listado.
 * ## Cuándo no usarlo
 * No como tarjeta de métricas ni para versiones inactivas.
 * ## Anatomía
 * Icono en una superficie de 48 px, nombre y versión, estado compacto, divisor y metadatos con
 * fecha de registro y SHA-256 copiable.
 * ## Accesibilidad
 * El nombre es `h2`; el estado acompaña su texto con un punto decorativo; la fecha y el hash se
 * agrupan en una lista de definiciones.
 * ## Responsive
 * Metadatos en una columna en móvil y dos desde `sm`; el nombre largo rompe línea sin desbordar.
 */
export function ModeloActivo({ activos, hayVersiones }: ModeloActivoProps) {
  return (
    <section
      aria-labelledby="modelo-activo-titulo"
      className="rounded-card border border-border bg-surface p-5"
    >
      <p className="text-small font-medium text-muted-foreground" id="modelo-activo-titulo">
        Modelo activo
      </p>

      {activos.length > 1 ? (
        <div className="mt-3">
          <Callout tone="danger" title="Inconsistencia de modelos activos" role="alert">
            <p>
              El servidor devolvió {activos.length} modelos activos a la vez. No se elige ninguno
              hasta corregir el estado.
            </p>
            <ul className="mt-2 list-disc pl-5">
              {activos.map((modelo) => (
                <li key={modelo.id}>
                  {modelo.nombre} {modelo.version}
                </li>
              ))}
            </ul>
          </Callout>
        </div>
      ) : activos.length === 0 ? (
        <div className="mt-3 flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">No hay ningún modelo activo</h2>
          <p className="text-sm text-muted-foreground">
            {hayVersiones
              ? 'Activa una de las versiones registradas para sustituir la versión actual.'
              : 'Sube un paquete de pesos y actívalo cuando esté registrado.'}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-surface-subtle text-muted-foreground">
              <Cpu aria-hidden="true" className="size-6" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-2xl font-semibold leading-tight text-foreground">
                Versión {activos[0] ? versionMostrada(activos[0].version) : null}
              </h2>
              <p className="break-words font-mono text-sm text-muted-foreground">
                {activos[0]?.nombre}
              </p>
              <StatusBadge kind="user" status="Activo" compact className="mt-1" />
            </div>
          </div>

          <dl className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Fecha de registro</dt>
              <dd className="text-sm text-foreground">
                {activos[0] ? fechaDeRegistro(activos[0].creado_en) : null}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">SHA-256 de los pesos</dt>
              <dd>
                {activos[0] ? (
                  <HashCopiable
                    hash={activos[0].hash_pesos}
                    etiqueta={`modelo activo ${activos[0].nombre} ${activos[0].version}`}
                  />
                ) : null}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
