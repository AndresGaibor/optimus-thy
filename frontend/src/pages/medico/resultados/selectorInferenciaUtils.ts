import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import { partesFechaHora } from '../resultadosFormato';

export interface GrupoImagen {
  imagen: ImagenCaso | undefined;
  posicion: number;
  analisis: Inferencia[];
}

function instante(inferencia: Inferencia): number {
  const valor = Date.parse(inferencia.creado_en);
  return Number.isNaN(valor) ? Number.NEGATIVE_INFINITY : valor;
}

export function agruparPorImagen(inferencias: Inferencia[], imagenes: ImagenCaso[]): GrupoImagen[] {
  const grupos: GrupoImagen[] = [];
  imagenes.forEach((imagen, indice) => {
    const analisis = inferencias
      .filter((inferencia) => inferencia.imagen_id === imagen.id)
      .sort((a, b) => instante(b) - instante(a));
    if (analisis.length > 0) grupos.push({ imagen, posicion: indice + 1, analisis });
  });
  for (const inferencia of inferencias) {
    if (imagenes.some((imagen) => imagen.id === inferencia.imagen_id)) continue;
    const existente = grupos.find(
      (grupo) =>
        grupo.imagen === undefined && grupo.analisis[0]?.imagen_id === inferencia.imagen_id,
    );
    if (existente) {
      existente.analisis.push(inferencia);
      existente.analisis.sort((a, b) => instante(b) - instante(a));
    } else {
      grupos.push({ imagen: undefined, posicion: 0, analisis: [inferencia] });
    }
  }
  return grupos;
}

export function etiquetasHistorial(analisis: Inferencia[]): Map<string, string> {
  const bases = new Map<string, string>();
  const conteo = new Map<string, number>();
  for (const item of analisis) {
    const fecha = partesFechaHora(item.creado_en).completa;
    const base = `${fecha} · ${item.modelo.nombre} ${item.modelo.version}`;
    bases.set(item.id, base);
    conteo.set(base, (conteo.get(base) ?? 0) + 1);
  }
  const ocurrencias = new Map<string, number>();
  const resultado = new Map<string, string>();
  for (const item of analisis) {
    const base = bases.get(item.id) ?? '';
    const total = conteo.get(base) ?? 0;
    if (total <= 1) {
      resultado.set(item.id, base);
      continue;
    }
    const numero = (ocurrencias.get(base) ?? 0) + 1;
    ocurrencias.set(base, numero);
    resultado.set(item.id, `${base} · Análisis ${numero}`);
  }
  return resultado;
}

export function fechaCorta(inferencia: Inferencia): string {
  const partes = partesFechaHora(inferencia.creado_en);
  if (!partes.valida) return partes.fecha;
  return `${partes.fecha.replace(/\s+\d{4}$/u, '')} · ${partes.hora}`;
}
