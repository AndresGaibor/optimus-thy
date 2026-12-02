import type { ModeloIA } from '../../api/modelos';
import { fechaLarga } from '../../lib/fecha';

/** Nombres exactos que el servidor exige dentro del paquete. */
export const NOMBRES_REQUERIDOS = ['best_yolo.pt', 'best_bgaunet.keras', 'best_swin.pth'] as const;

/** Límite del paquete, alineado con el backend. */
export const LIMITE_PAQUETE = 600 * 1024 * 1024;

/** Motivo de rechazo del archivo; `null` si cumple el contrato del cliente. */
export function validarPaquete(archivo: File): string | null {
  if (!archivo.name.toLowerCase().endsWith('.zip')) {
    return 'El archivo debe ser un paquete ZIP.';
  }
  if (archivo.size === 0) return 'El archivo está vacío.';
  if (archivo.size > LIMITE_PAQUETE) return 'El paquete supera el límite de 600 MiB.';
  return null;
}

/** Tamaño legible en MiB con un decimal. */
export function tamanoEnMiB(bytes: number): string {
  const valor = bytes / (1024 * 1024);
  return `${valor.toLocaleString('es-EC', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} MiB`;
}

/** SHA-256 abreviado a 12 caracteres cuando hace falta. */
export function hashAbreviado(hash: string): string {
  return hash.length > 12 ? `${hash.slice(0, 12)}…` : hash;
}

/** Fecha absoluta con año; nunca lanza con un valor inválido. */
export function fechaDeRegistro(valor: string): string {
  return fechaLarga(valor) ?? 'Fecha no disponible';
}

/** Versión con un único prefijo `v`, sin duplicarlo si la API ya lo trae. */
export function versionMostrada(version: string): string {
  return /^v/i.test(version) ? version : `v${version}`;
}

/** Mismo slug que usa el backend para comparar identificadores normalizados. */
export function slugIdentificador(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '');
}

/** Mensaje humano de un fallo desconocido. */
export function mensajeDeFallo(fallo: unknown, porDefecto: string): string {
  return fallo instanceof Error && fallo.message ? fallo.message : porDefecto;
}

/** Identificadores que ya tenían esa versión antes de comenzar la operación. */
export function idsDeVersion(modelos: ModeloIA[], nombre: string, version: string): Set<string> {
  const nombreNormal = slugIdentificador(nombre);
  const versionNormal = slugIdentificador(version);
  return new Set(
    modelos
      .filter((modelo) => modelo.nombre === nombreNormal && modelo.version === versionNormal)
      .map((modelo) => modelo.id),
  );
}

/**
 * Busca en el listado la versión que pudo quedar registrada tras un cierre incierto.
 *
 * Excluye las versiones que ya existían antes de la operación: encontrar una de ellas no es
 * evidencia de que esta subida se haya completado.
 */
export function versionRegistrada(
  modelos: ModeloIA[],
  nombre: string,
  version: string,
  idsPrevios: ReadonlySet<string> = new Set(),
): ModeloIA | null {
  const nombreNormal = slugIdentificador(nombre);
  const versionNormal = slugIdentificador(version);
  return (
    modelos.find(
      (modelo) =>
        modelo.nombre === nombreNormal &&
        modelo.version === versionNormal &&
        !idsPrevios.has(modelo.id),
    ) ?? null
  );
}
