import { useEffect, useState } from 'react';
import { Button, Callout, Dialog, Field, FileDropzone, Input } from '../../design-system';
import { ArchivoElegido } from './ArchivoElegido';
import { ContenidoPaquete } from './ContenidoPaquete';
import { ProgresoSubida } from './ProgresoSubida';
import { useSubidaModelo, type DatosSubida } from './useSubidaModelo';

interface ModeloSubidaDialogProps {
  abierto: boolean;
  onCerrar: () => void;
  alSubir: (datos: DatosSubida) => Promise<unknown>;
}

/**
 * Diálogo para registrar un paquete de pesos con sus datos de identificación.
 *
 * ## Cuándo usarlo
 * Desde «Subir modelo» en la página de Modelos de IA.
 * ## Cuándo no usarlo
 * Para activar versiones ni para editar modelos ya registrados.
 * ## Anatomía
 * Selector o fila del ZIP, contenido requerido, nombre y versión, aviso de registro inactivo,
 * progreso por trozos y pie con Cancelar y Subir modelo.
 * ## Accesibilidad
 * Campos con etiqueta, ayuda y error; el progreso y el resultado se anuncian; los errores no
 * cierran el diálogo. Escape y cierre externo se bloquean durante la subida.
 * ## Responsive
 * Diálogo centrado de 576 px desde `sm`; contenido y campos en una columna en móvil.
 */
export function ModeloSubidaDialog({ abierto, onCerrar, alSubir }: ModeloSubidaDialogProps) {
  const subida = useSubidaModelo(alSubir);
  const [reemplazando, setReemplazando] = useState(false);

  useEffect(() => {
    if (!abierto) setReemplazando(false);
  }, [abierto]);

  useEffect(() => {
    if (!subida.enviando) return;
    const avisar = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [subida.enviando]);

  const cerrar = () => {
    if (subida.enviando) return;
    subida.limpiar();
    onCerrar();
  };

  const enviar = async () => {
    if (await subida.enviar()) onCerrar();
  };

  const completo =
    Boolean(subida.archivo) && Boolean(subida.nombre.trim()) && Boolean(subida.version.trim());

  return (
    <Dialog
      open={abierto}
      onOpenChange={(valor) => {
        if (!valor) cerrar();
      }}
      title="Subir modelo"
      description="Registra un nuevo paquete de pesos en el sistema."
      size={null}
      className="sm:max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={cerrar} disabled={subida.enviando}>
            Cancelar
          </Button>
          <Button
            onClick={() => void enviar()}
            loading={subida.enviando}
            disabled={!completo || subida.enviando}
          >
            Subir modelo
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          {subida.archivo && !reemplazando ? (
            <ArchivoElegido
              archivo={subida.archivo}
              deshabilitado={subida.enviando}
              onCambiar={() => setReemplazando(true)}
              onQuitar={subida.quitar}
            />
          ) : (
            <FileDropzone
              accept=".zip,application/zip"
              label="Arrastra el paquete ZIP aquí o selecciona un archivo de tu equipo"
              hint="Archivo ZIP · Máximo 600 MiB"
              error={subida.errorArchivo}
              disabled={subida.enviando}
              onFiles={(archivos) => {
                const primero = archivos[0];
                if (primero) subida.elegir(primero);
                setReemplazando(false);
              }}
              onRechazo={subida.rechazar}
            />
          )}
          {subida.archivo && reemplazando ? (
            <div>
              <Button variant="ghost" size="sm" onClick={() => setReemplazando(false)}>
                Conservar archivo actual
              </Button>
            </div>
          ) : null}
        </div>

        <ContenidoPaquete />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre del modelo" required hint="Ejemplo: idi-086">
            <Input
              value={subida.nombre}
              placeholder="idi-086"
              autoComplete="off"
              disabled={subida.enviando}
              onChange={(evento) => subida.setNombre(evento.currentTarget.value)}
            />
          </Field>
          <Field label="Versión" required hint="Ejemplo: v1.0">
            <Input
              value={subida.version}
              placeholder="v1.0"
              autoComplete="off"
              disabled={subida.enviando}
              onChange={(evento) => subida.setVersion(evento.currentTarget.value)}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-small text-muted-foreground">
            El servidor guarda nombre y versión en minúsculas y sustituye los caracteres no
            admitidos.
          </p>
          <p className="text-small text-muted-foreground">
            El modelo se registra inactivo; actívalo cuando quieras.
          </p>
        </div>

        {subida.etapa && subida.archivo ? (
          <ProgresoSubida
            etapa={subida.etapa}
            fraccion={subida.fraccion}
            bytes={subida.bytes}
            progresoServidor={subida.progresoServidor}
            total={subida.archivo.size}
          />
        ) : null}

        {subida.errorEnvio ? (
          <Callout tone="danger" title="No se pudo registrar el modelo" role="alert">
            {subida.errorEnvio}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
