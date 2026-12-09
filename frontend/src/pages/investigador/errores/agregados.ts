import type { ErrorPrediccion } from '../../../api/errores';

export interface GrupoModelo {
  id: string;
  nombre: string;
  version: string;
  total: number;
  falsosPositivos: number;
  falsosNegativos: number;
}

export interface PuntoMes {
  clave: string;
  etiqueta: string;
  total: number;
  falsosPositivos: number;
  falsosNegativos: number;
}

export interface BinConfianza {
  rango: string;
  desde: number;
  hasta: number;
  falsosPositivos: number;
  falsosNegativos: number;
}

export interface AgregadosErrores {
  porModelo: GrupoModelo[];
  porMes: PuntoMes[];
  porConfianza: BinConfianza[];
  conConfianza: number;
}

const BINS: Array<{ rango: string; desde: number; hasta: number }> = [
  { rango: '0.0–0.2', desde: 0, hasta: 0.2 },
  { rango: '0.2–0.4', desde: 0.2, hasta: 0.4 },
  { rango: '0.4–0.6', desde: 0.4, hasta: 0.6 },
  { rango: '0.6–0.8', desde: 0.6, hasta: 0.8 },
  { rango: '0.8–1.0', desde: 0.8, hasta: 1 },
];

function etiquetaMes(clave: string): string {
  const fecha = new Date(`${clave}-01T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return clave;
  return new Intl.DateTimeFormat('es-EC', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fecha);
}

/** Agrega todos los errores filtrados, no solo la página visible. */
export function calcularAgregados(items: ErrorPrediccion[]): AgregadosErrores {
  const modelos = new Map<string, GrupoModelo>();
  const meses = new Map<string, PuntoMes>();
  const confianza = BINS.map((bin) => ({
    ...bin,
    falsosPositivos: 0,
    falsosNegativos: 0,
  }));
  let conConfianza = 0;

  for (const item of items) {
    const modelo = modelos.get(item.modelo.id) ?? {
      id: item.modelo.id,
      nombre: item.modelo.nombre,
      version: item.modelo.version,
      total: 0,
      falsosPositivos: 0,
      falsosNegativos: 0,
    };
    modelo.total += 1;
    if (item.tipo === 'falso_positivo') modelo.falsosPositivos += 1;
    else modelo.falsosNegativos += 1;
    modelos.set(item.modelo.id, modelo);

    const clave = item.creado_en.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(clave)) {
      const mes = meses.get(clave) ?? {
        clave,
        etiqueta: etiquetaMes(clave),
        total: 0,
        falsosPositivos: 0,
        falsosNegativos: 0,
      };
      mes.total += 1;
      if (item.tipo === 'falso_positivo') mes.falsosPositivos += 1;
      else mes.falsosNegativos += 1;
      meses.set(clave, mes);
    }

    if (item.confianza !== null) {
      conConfianza += 1;
      const indice = Math.min(
        BINS.length - 1,
        Math.max(0, Math.floor(item.confianza * BINS.length)),
      );
      const bin = confianza[indice];
      if (bin) {
        if (item.tipo === 'falso_positivo') bin.falsosPositivos += 1;
        else bin.falsosNegativos += 1;
      }
    }
  }

  return {
    porModelo: [...modelos.values()].sort(
      (a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, 'es'),
    ),
    porMes: [...meses.values()].sort((a, b) => a.clave.localeCompare(b.clave)),
    porConfianza: confianza,
    conConfianza,
  };
}
