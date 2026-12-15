import type { Inferencia } from '../../../api/resultados';
import { partesFechaHora } from '../resultadosFormato';

const FORMATO_HORA_SEGUNDOS = new Intl.DateTimeFormat('es-EC', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Guayaquil',
});

function horaConSegundos(valor: string): string | null {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : FORMATO_HORA_SEGUNDOS.format(fecha);
}

function referenciaCorta(id: string, ids: string[]): string {
  if (id.length <= 12) return id;
  for (let longitud = 8; longitud <= id.length; longitud += 1) {
    const prefijo = id.slice(0, longitud);
    if (ids.every((otro) => otro === id || !otro.startsWith(prefijo))) return prefijo;
  }
  return id;
}

export interface EtiquetasHistorial {
  etiquetas: Map<string, string>;
  masRecienteId: string | null;
}

/** Etiqueta cada análisis por fecha/modelo visibles y desambigua colisiones reales. */
export function etiquetasHistorial(historial: Inferencia[]): EtiquetasHistorial {
  const bases = historial.map((fila) =>
    `${partesFechaHora(fila.creado_en).completa} · ${fila.modelo.nombre} ${fila.modelo.version}`.trim(),
  );
  const conteoBase = new Map<string, number>();
  for (const base of bases) conteoBase.set(base, (conteoBase.get(base) ?? 0) + 1);
  const etiquetas = new Map<string, string>();

  historial.forEach((fila, indice) => {
    const base = bases[indice]!;
    if ((conteoBase.get(base) ?? 0) <= 1) {
      etiquetas.set(fila.id, base);
      return;
    }
    const grupo = historial.filter((_, otroIndice) => bases[otroIndice] === base);
    const segundos = grupo.map((item) => horaConSegundos(item.creado_en));
    const todosConSegundos = segundos.every((valor): valor is string => valor !== null);
    const segundosDistintos = todosConSegundos && new Set(segundos).size > 1;
    if (!segundosDistintos) {
      etiquetas.set(
        fila.id,
        `${base} · ${referenciaCorta(
          fila.id,
          grupo.map((item) => item.id),
        )}`,
      );
      return;
    }
    const etiquetaConSegundos = `${base} · ${segundos[indice]}`;
    const mismoSegundo = grupo.filter(
      (_, otroIndice) => `${base} · ${segundos[otroIndice]}` === etiquetaConSegundos,
    );
    if (mismoSegundo.length > 1) {
      etiquetas.set(
        fila.id,
        `${etiquetaConSegundos} · ${referenciaCorta(
          fila.id,
          mismoSegundo.map((item) => item.id),
        )}`,
      );
    } else {
      etiquetas.set(fila.id, etiquetaConSegundos);
    }
  });

  const instantes = historial.map((fila) => {
    const instante = Date.parse(fila.creado_en);
    return Number.isNaN(instante) ? null : instante;
  });
  const fechasValidas = instantes.every((instante): instante is number => instante !== null);
  const maxFecha = fechasValidas && instantes.length > 0 ? Math.max(...instantes) : null;
  const idsMasRecientes =
    maxFecha === null ? [] : historial.filter((_, indice) => instantes[indice] === maxFecha);
  const masRecienteId = idsMasRecientes.length === 1 ? (idsMasRecientes[0]?.id ?? null) : null;
  return { etiquetas, masRecienteId };
}
