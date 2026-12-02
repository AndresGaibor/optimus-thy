import { TAMANO_MAXIMO_BYTES, esImagenAceptada } from './compartidos';

/** Estado de cada archivo dentro de una subida múltiple. */
export type EstadoArchivo = 'en_cola' | 'subiendo' | 'lista' | 'error' | 'incierta' | 'rechazado';

/** Archivo elegido y el resultado de su propia subida. */
export interface ArchivoEnSubida {
  archivo: File;
  estado: EstadoArchivo;
  error: string | null;
}

export interface OpcionesSubida {
  /** Caso al que se sube la ecografía. */
  casoId: string;
  /** Se invoca tras una subida correcta con cuántos archivos se guardaron. */
  alSubir: (subidas: number) => void | Promise<void>;
}

/** Estado y acciones del diálogo para subir una o varias ecografías. */
export interface SubidaEcografia {
  abierta: boolean;
  archivos: ArchivoEnSubida[];
  guardando: boolean;
  errorReconciliacion: string | null;
  subir: () => Promise<void>;
  abrir: () => void;
  elegir: (files: File[]) => void;
  rechazar: (files: File[]) => void;
  quitar: (archivo: File) => void;
  cambiarApertura: (abierto: boolean) => void;
}

/** Identidad de un archivo elegido, para no repetirlo en la lista. */
export function clave(archivo: File): string {
  return `${archivo.name}:${archivo.size}:${archivo.lastModified}`;
}

/** Motivo por el que un archivo no se puede subir; `null` si es válido. */
export function motivoDeRechazo(archivo: File): string | null {
  if (!esImagenAceptada(archivo)) return 'Solo se aceptan imágenes PNG o JPEG.';
  if (archivo.size === 0) return 'El archivo está vacío.';
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    return 'La imagen supera los 15 MB. Reduce su tamaño antes de subirla.';
  }
  return null;
}

/** Añade archivos sin repetir los ya elegidos. */
export function agregarArchivos(
  actuales: ArchivoEnSubida[],
  files: File[],
  estado: EstadoArchivo,
  motivo: string | null,
): ArchivoEnSubida[] {
  const existentes = new Set(actuales.map((item) => clave(item.archivo)));
  const nuevos: ArchivoEnSubida[] = [];
  for (const archivo of files) {
    const identificador = clave(archivo);
    if (existentes.has(identificador)) continue;
    existentes.add(identificador);
    nuevos.push({ archivo, estado, error: motivo });
  }
  return [...actuales, ...nuevos];
}
