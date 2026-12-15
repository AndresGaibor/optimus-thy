import type { TipoBusquedaIdentidad } from '../../api/pacientes';

export type ModoBusquedaPaciente = 'nombre' | 'documento' | 'codigo';

export interface BusquedaIdentidadActiva {
  tipo: TipoBusquedaIdentidad;
  consulta: string;
  incluirArchivados: boolean;
  desplazamiento: number;
}

export type ErrorBusquedaIdentidad = 'sin_permiso' | 'general' | null;

export const LIMITE_RESULTADOS_IDENTIDAD = 20;

export function normalizarNombreIdentidad(valor: string): string {
  return valor
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

/** Valida sin enviar PII: nombre útil >= 3 o documento completo del contrato de alta. */
export function validarConsultaIdentidad(
  modo: Exclude<ModoBusquedaPaciente, 'codigo'>,
  consulta: string,
): string | null {
  const valor = consulta.trim();
  if (modo === 'nombre') {
    if (valor.length > 120) {
      return 'La búsqueda por nombre no puede superar los 120 caracteres.';
    }
    const normalizada = normalizarNombreIdentidad(valor);
    const tokens = normalizada.split(' ').filter(Boolean);
    const palabrasValidas =
      tokens.length > 0 &&
      tokens.every(
        (token) => [...token].filter((caracter) => /[\p{L}\p{N}]/u.test(caracter)).length >= 3,
      );
    if (!palabrasValidas) {
      return 'Escribe al menos 3 letras o números para buscar por nombre y apellidos.';
    }
    return null;
  }
  if (!/^[A-Za-z0-9 .-]{5,20}$/.test(valor)) {
    return 'Escribe el documento completo: entre 5 y 20 caracteres alfanuméricos, espacios, puntos o guiones.';
  }
  return null;
}

export function claveNombreIdentidad(item: { nombres: string; apellidos: string }): string {
  return normalizarNombreIdentidad(`${item.nombres} ${item.apellidos}`);
}
