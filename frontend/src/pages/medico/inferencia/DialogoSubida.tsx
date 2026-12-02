import { FileImage, X } from 'lucide-react';
import {
  Badge,
  Button,
  Callout,
  Dialog,
  DialogClose,
  FileDropzone,
  Progress,
  type BadgeTone,
} from '../../../design-system';
import { formatearBytes } from '../visor/formato';
import { clave, type ArchivoEnSubida, type EstadoArchivo } from './subidaArchivos';

interface DialogoSubidaProps {
  /** Estado de apertura del diálogo. */
  abierto: boolean;
  /** Archivos elegidos con el resultado de su subida. */
  archivos: ArchivoEnSubida[];
  /** Indica si hay una subida en curso. */
  guardando: boolean;
  /** La subida terminó pero el listado no pudo reconciliarse. */
  errorReconciliacion: string | null;
  /** Notifica los cambios de apertura del diálogo. */
  onCambiarApertura: (abierto: boolean) => void;
  /** Recibe los archivos soltados o elegidos. */
  onArchivo: (archivos: File[]) => void;
  /** Recibe los archivos descartados por el selector. */
  onRechazo: (archivos: File[]) => void;
  /** Retira un archivo que aún no se ha subido. */
  onQuitar: (archivo: File) => void;
  /** Ejecuta la subida de los archivos pendientes o fallidos. */
  onSubir: () => void;
}

const ETIQUETA: Record<EstadoArchivo, string> = {
  en_cola: 'En cola',
  subiendo: 'Subiendo',
  lista: 'Lista',
  error: 'Error',
  incierta: 'Sin confirmar',
  rechazado: 'Rechazado',
};

const TONO: Record<EstadoArchivo, BadgeTone> = {
  en_cola: 'neutral',
  subiendo: 'info',
  lista: 'success',
  error: 'danger',
  incierta: 'warning',
  rechazado: 'danger',
};

/** Diálogo para cargar una o varias ecografías PNG o JPEG al caso. */
export function DialogoSubida({
  abierto,
  archivos,
  guardando,
  errorReconciliacion,
  onCambiarApertura,
  onArchivo,
  onRechazo,
  onQuitar,
  onSubir,
}: DialogoSubidaProps) {
  const total = archivos.filter((item) => item.estado !== 'rechazado').length;
  const listas = archivos.filter((item) => item.estado === 'lista').length;
  const hayFallidos = archivos.some((item) => item.estado === 'error');
  const puedeSubir = archivos.some((item) => item.estado === 'en_cola' || item.estado === 'error');

  const manejarApertura = (valor: boolean) => {
    if (!valor && guardando) return;
    onCambiarApertura(valor);
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={manejarApertura}
      title="Subir ecografías"
      description="Cada archivo se guarda como una copia saneada, sin metadatos EXIF ni ICC."
      className="sm:max-w-xl"
      footer={
        <>
          <DialogClose asChild>
            <Button variant="outline" disabled={guardando}>
              Cancelar
            </Button>
          </DialogClose>
          <Button onClick={onSubir} disabled={!puedeSubir || guardando} loading={guardando}>
            {hayFallidos ? 'Reintentar subida' : 'Subir ecografía'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FileDropzone
          accept="image/png,image/jpeg"
          multiple
          disabled={guardando}
          label="Selecciona una o varias ecografías PNG o JPEG"
          hint="Máximo 15 MB por archivo. La copia se guarda sin metadatos."
          onFiles={onArchivo}
          onRechazo={onRechazo}
        />
        {errorReconciliacion ? (
          <Callout tone="warning" title="Listado sin confirmar">
            {errorReconciliacion}
          </Callout>
        ) : null}
        {archivos.length > 0 ? (
          <div className="flex flex-col gap-3">
            {total > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground" role="status">
                  {listas} de {total} archivos guardados.
                </p>
                <Progress label="Archivos guardados" value={listas} max={Math.max(total, 1)} />
              </div>
            ) : null}
            <ul aria-label="Archivos elegidos" className="flex flex-col gap-2">
              {archivos.map((item) => (
                <li
                  key={clave(item.archivo)}
                  className="flex flex-col gap-1 rounded-md border border-border p-3"
                >
                  <div className="flex items-center gap-2">
                    <FileImage
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm" title={item.archivo.name}>
                        {item.archivo.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatearBytes(item.archivo.size)} · {ETIQUETA[item.estado]}
                      </p>
                    </div>
                    <Badge tone={TONO[item.estado]}>{ETIQUETA[item.estado]}</Badge>
                    {!guardando && item.estado !== 'lista' && item.estado !== 'subiendo' ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Quitar ${item.archivo.name}`}
                        title="Quitar archivo"
                        onClick={() => onQuitar(item.archivo)}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                  {item.error ? (
                    <p className="text-sm font-medium text-danger">{item.error}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
