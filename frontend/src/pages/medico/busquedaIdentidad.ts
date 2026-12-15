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

const PARTICULAS_NOMBRE = new Set([
  'al',
  'da',
  'das',
  'de',
  'del',
  'do',
  'dos',
  'e',
  'el',
  'la',
  'las',
  'los',
  'un',
  'una',
  'unas',
  'unos',
  'y',
]);

/**
 * Valida sin enviar PII. Se admite partículas o nombres cortos (de, del, la, Li)
 * solo si la consulta incluye al menos un término significativo de 3+ letras o números.
 */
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
    const hayTerminoSignificativo = tokens.some((token) => {
      if (PARTICULAS_NOMBRE.has(token)) return false;
      return [...token].filter((caracter) => /[\p{L}\p{N}]/u.test(caracter)).length >= 3;
    });
    if (!hayTerminoSignificativo) {
      return 'Incluye al menos un nombre o apellido con 3 letras o números.';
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
