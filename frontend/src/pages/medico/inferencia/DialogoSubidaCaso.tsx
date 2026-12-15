import { DialogoSubida } from './DialogoSubida';
import type { SubidaEcografia } from './subidaArchivos';

interface DialogoSubidaCasoProps {
  subida: SubidaEcografia;
}

/** Conecta el estado de subida del caso con el diálogo reutilizable. */
export function DialogoSubidaCaso({ subida }: DialogoSubidaCasoProps) {
  return (
    <DialogoSubida
      abierto={subida.abierta}
      archivos={subida.archivos}
      guardando={subida.guardando}
      errorReconciliacion={subida.errorReconciliacion}
      onCambiarApertura={subida.cambiarApertura}
      onArchivo={subida.elegir}
      onRechazo={subida.rechazar}
      onQuitar={subida.quitar}
      onSubir={() => void subida.subir()}
    />
  );
}
