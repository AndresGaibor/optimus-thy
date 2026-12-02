import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ModeloIA } from '../../api/modelos';
import { Button, Callout, DataPanel, EmptyState, PageHeader, Spinner } from '../../design-system';
import { ModeloActivacionDialog } from './ModeloActivacionDialog';
import { ModeloActivo } from './ModeloActivo';
import { ModeloSubidaDialog } from './ModeloSubidaDialog';
import { ModelosTabla } from './ModelosTabla';
import { useModelosIA } from './useModelosIA';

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
 * Encabezado, mensajes operativos, superficie del modelo activo y panel de versiones con su pie.
 * ## Accesibilidad
 * Un solo `h1`; la sección de versiones se nombra con `aria-labelledby`; los avisos usan
 * `role="status"` o `role="alert"` y los diálogos gestionan su foco.
 * ## Responsive
 * Todo ocupa el ancho disponible; en móvil los metadatos se apilan y la tabla desplaza en
 * horizontal sin cortar acciones.
 */
export function ModelosPage() {
  const modelos = useModelosIA();
  const [subidaAbierta, setSubidaAbierta] = useState(false);
  const [porActivar, setPorActivar] = useState<ModeloIA | null>(null);

  const activos = modelos.modelos.filter((modelo) => modelo.activo);
  const ocupada = modelos.operacion !== null;
  const { aviso, cerrarAviso } = modelos;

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
        description="Gestiona los paquetes de pesos y la versión activa del sistema."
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
        <>
          <ModeloActivo activos={activos} hayVersiones={modelos.modelos.length > 0} />

          <section aria-labelledby="versiones-registradas" className="flex flex-col gap-3">
            <h2 id="versiones-registradas" className="text-lg font-semibold text-foreground">
              Versiones registradas
            </h2>
            <DataPanel
              footer={
                <p className="text-sm text-muted-foreground">
                  {textoDeVersiones(modelos.modelos.length)}
                </p>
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
                />
              )}
            </DataPanel>
          </section>
        </>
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
    </section>
  );
}
