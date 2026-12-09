import type { ReactNode } from 'react';
import type { ModeloIA } from '../../api/modelos';
import { Button, Dialog, DialogClose, StatusBadge } from '../../design-system';
import { HashCopiable } from './HashCopiable';
import { fechaDeRegistro, versionMostrada } from './modelosIA';

export interface ModeloDetalleProps {
  /** Versión inspeccionada; `null` cierra el panel. */
  modelo: ModeloIA | null;
  onCerrar: () => void;
}

/**
 * Panel lateral con los datos técnicos de una versión registrada.
 *
 * ## Cuándo usarlo
 * Desde «Detalle» en la tabla de versiones, para revisar integridad y origen del paquete.
 * ## Cuándo no usarlo
 * Para activar versiones ni para editar sus datos: el registro es de solo lectura.
 * ## Anatomía
 * Estado, fecha, identificador, SHA-256 completo con acción de copia y ruta de los pesos.
 * ## Accesibilidad
 * El panel se nombra con su título y la versión; los datos van en listas de definiciones y el
 * cierre conserva el foco.
 * ## Responsive
 * Ocupa el ancho disponible en móvil y un panel lateral fijo en escritorio; el hash largo rompe
 * línea sin desbordar.
 */
export function ModeloDetalle({ modelo, onCerrar }: ModeloDetalleProps) {
  return (
    <Dialog
      open={modelo !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      side="right"
      title="Detalle de la versión"
      description={modelo ? `${modelo.nombre} ${versionMostrada(modelo.version)}` : undefined}
      footer={
        <DialogClose asChild>
          <Button variant="secondary">Cerrar</Button>
        </DialogClose>
      }
    >
      {modelo ? (
        <div className="flex flex-col gap-5 text-sm">
          <Seccion titulo="Estado y registro">
            <Campo
              nombre="Estado"
              valor={
                <StatusBadge kind="user" status={modelo.activo ? 'Activo' : 'Inactivo'} compact />
              }
            />
            <Campo nombre="Fecha de registro" valor={fechaDeRegistro(modelo.creado_en)} />
            <Campo nombre="Modelo" valor={modelo.nombre} />
            <Campo nombre="Versión" valor={versionMostrada(modelo.version)} />
            <Campo
              nombre="Identificador"
              valor={<code className="break-all font-mono text-small">{modelo.id}</code>}
            />
          </Seccion>

          <Seccion titulo="Integridad del paquete">
            <Campo
              nombre="SHA-256 de los pesos"
              valor={
                <HashCopiable
                  hash={modelo.hash_pesos}
                  etiqueta={`${modelo.nombre} ${versionMostrada(modelo.version)}`}
                  mostrarCompleto
                />
              }
            />
            <Campo
              nombre="Ruta de los pesos"
              valor={
                modelo.ruta_pesos ? (
                  <code className="break-all font-mono text-small">{modelo.ruta_pesos}</code>
                ) : (
                  'No registrada'
                )
              }
            />
          </Seccion>

          <p className="text-small text-muted-foreground">
            El SHA-256 permite comprobar que el paquete registrado coincide con los pesos
            desplegados.
          </p>
        </div>
      ) : null}
    </Dialog>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {titulo}
      </h3>
      <dl className="divide-y divide-border">{children}</dl>
    </section>
  );
}

function Campo({ nombre, valor }: { nombre: string; valor: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3">
      <dt className="text-muted-foreground sm:w-40 sm:shrink-0">{nombre}</dt>
      <dd className="min-w-0 break-words text-foreground">{valor}</dd>
    </div>
  );
}
