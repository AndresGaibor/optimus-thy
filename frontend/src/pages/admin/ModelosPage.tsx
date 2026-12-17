import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ModeloIA } from '../../api/modelos';
import { obtenerTablero } from '../../api/tablero';
import { Button, Callout, DataPanel, EmptyState, PageHeader, Spinner } from '../../design-system';
import { ModeloActivacionDialog } from './ModeloActivacionDialog';
import { ModeloDetalle } from './ModeloDetalle';
import { ModeloSubidaDialog } from './ModeloSubidaDialog';
import { ModelosEstadoRegistro, type EstadoServicioIA } from './ModelosEstadoRegistro';
import { ModelosTabla } from './ModelosTabla';
import { useModelosIA } from './useModelosIA';
import { versionMostrada } from './modelosIA';

function textoDeVersiones(cantidad: number): string {
  return cantidad === 1 ? '1 versión registrada' : `${cantidad} versiones registradas`;
}

/**
 * Administración de los paquetes de pesos y de la versión activa.
 *
 * ## Cuándo usarlo
 * Es la pantalla `/administrador/modelos`; requiere `ajustes.gestionar`.
 * ## Cuándo no usarlo
 * No muestra métricas de entrenamiento ni estado del servicio de IA.
 * ## Anatomía
 * Encabezado, mensajes operativos, avisos de estado del registro y panel único de versiones con
 * acciones de detalle, activación y subida.
 * ## Accesibilidad
 * Un solo `h1`; la sección de versiones se nombra con `aria-labelledby`; los avisos usan
 * `role="status"` o `role="alert"` y los diálogos gestionan su foco.
 * ## Responsive
 * Todo ocupa el ancho disponible; en móvil la tabla desplaza en horizontal y el panel de detalle
 * se adapta al ancho de la pantalla.
 */
export function ModelosPage() {
  const modelos = useModelosIA();
  const [subidaAbierta, setSubidaAbierta] = useState(false);
  const [porActivar, setPorActivar] = useState<ModeloIA | null>(null);
  const [detalle, setDetalle] = useState<ModeloIA | null>(null);
  const [servicioIA, setServicioIA] = useState<EstadoServicioIA>(null);

  const activos = modelos.modelos.filter((modelo) => modelo.activo);
  const ocupada = modelos.operacion !== null;
  const { aviso, cerrarAviso } = modelos;

  useEffect(() => {
    let cancelado = false;
    obtenerTablero(1)
      .then((tablero) => {
        if (cancelado) return;
        const servicioIA = tablero.servicios.find((servicio) => servicio.nombre === 'servicio_ia');
        setServicioIA(
          servicioIA
            ? servicioIA.detalle
              ? { estado: servicioIA.estado, detalle: servicioIA.detalle }
              : { estado: servicioIA.estado }
            : null,
        );
      })
      .catch(() => {
        if (!cancelado) setServicioIA('error');
      });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(cerrarAviso, 6000);
    return () => window.clearTimeout(temporizador);
  }, [aviso, cerrarAviso]);

  const abrirSubida = () => {
    if (ocupada) return;
    setSubidaAbierta(true);
  };

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Modelos de IA"
        actions={
          <Button onClick={abrirSubida} disabled={ocupada}>
            <Plus aria-hidden="true" className="size-4" />
            Subir modelo
          </Button>
        }
      />

      {aviso ? (
        <Callout tone="success" role="status">
          {aviso}
        </Callout>
      ) : null}

      <ModelosEstadoRegistro activos={activos} servicioIA={servicioIA} />

      {modelos.cargando ? <Spinner size="lg" label="Cargando modelos de IA" /> : null}

      {!modelos.cargando && modelos.errorCarga ? (
        <div className="flex flex-col items-start gap-4">
          <Callout tone="danger" title="No se pudieron cargar los modelos" role="alert">
            Revisa la conexión y vuelve a intentarlo.
          </Callout>
          <Button variant="outline" onClick={() => void modelos.cargar()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {!modelos.cargando && !modelos.errorCarga ? (
        <section aria-labelledby="versiones-registradas" className="flex flex-col gap-3">
          <h2 id="versiones-registradas" className="text-lg font-semibold text-foreground">
            Versiones registradas
          </h2>

          {activos.length > 1 ? (
            <Callout tone="danger" title="Inconsistencia de modelos activos" role="alert">
              <p>
                El servidor devolvió {activos.length} modelos activos a la vez. No se elige ninguno
                hasta corregir el estado.
              </p>
              <ul className="mt-2 list-disc pl-5">
                {activos.map((modelo) => (
                  <li key={modelo.id}>
                    {modelo.nombre} {versionMostrada(modelo.version)}
                  </li>
                ))}
              </ul>
            </Callout>
          ) : null}

          {activos.length === 0 && modelos.modelos.length > 0 ? (
            <Callout tone="warning" title="No hay ningún modelo activo" role="alert">
              <p>Activa una de las versiones registradas para sustituir la versión actual.</p>
            </Callout>
          ) : null}

          <DataPanel
            footer={
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1 text-sm text-muted-foreground">
                <p>{textoDeVersiones(modelos.modelos.length)}</p>
                <p aria-hidden="true">·</p>
                <p>El detalle de cada versión reúne la fecha, el SHA-256 y la ruta del paquete.</p>
              </div>
            }
          >
            {modelos.modelos.length === 0 ? (
              <EmptyState
                as="h3"
                title="Aún no hay versiones registradas"
                description="Sube un paquete ZIP con los pesos del modelo para registrarlo."
                action={<Button onClick={abrirSubida}>Subir modelo</Button>}
              />
            ) : (
              <ModelosTabla
                modelos={modelos.modelos}
                ocupada={ocupada}
                onActivar={setPorActivar}
                onVerDetalle={setDetalle}
              />
            )}
          </DataPanel>
        </section>
      ) : null}

      <ModeloSubidaDialog
        abierto={subidaAbierta}
        onCerrar={() => setSubidaAbierta(false)}
        alSubir={(datos) => modelos.subir(datos)}
      />

      <ModeloActivacionDialog
        modelo={porActivar}
        activos={activos}
        onCerrar={() => setPorActivar(null)}
        onConfirmar={(modelo) => modelos.activar(modelo)}
      />

      <ModeloDetalle modelo={detalle} onCerrar={() => setDetalle(null)} />
    </section>
  );
}
