import type { NoduloInferencia } from '../../../api/resultados';
import { esProbabilidadValida } from '../resultadosFormato';
import type { CoherenciaIssue } from './coherenciaTipos';

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

/** Revisa integridad de un nódulo sin corregir ni inventar valores. */
export function revisarNodulo(
  nodulo: NoduloInferencia,
  ancho: number | null | undefined,
  alto: number | null | undefined,
  issues: CoherenciaIssue[],
): void {
  const indice = nodulo.indice;
  const etiqueta = Number.isInteger(indice) && indice > 0 ? `Nódulo ${indice}` : 'Nódulo';
  if (!Number.isInteger(indice) || indice <= 0) {
    issues.push({
      codigo: 'indice_invalido',
      mensaje: `${etiqueta}: índice inválido (${String(indice)}).`,
    });
  }
  if (nodulo.clase !== 'benigno' && nodulo.clase !== 'maligno') {
    issues.push(
      nodulo.clase == null
        ? {
            codigo: 'clase_nodulo_ausente',
            mensaje: `${etiqueta}: falta la clase informada.`,
            indice,
          }
        : {
            codigo: 'clase_nodulo_ausente',
            mensaje: `${etiqueta}: clase no reconocida (${String(nodulo.clase)}).`,
            indice,
          },
    );
  }
  const pb = nodulo.probabilidad_benigno;
  const pm = nodulo.probabilidad_maligno;
  for (const [nombre, valor] of [
    ['benigna', pb],
    ['maligna', pm],
  ] as const) {
    if (valor === null || valor === undefined) {
      issues.push({
        codigo: 'probabilidad_ausente',
        mensaje: `${etiqueta}: falta la puntuación de clase ${nombre}.`,
        indice,
      });
    } else if (!esProbabilidadValida(valor)) {
      issues.push({
        codigo: 'probabilidad_fuera_rango',
        mensaje: `${etiqueta}: puntuación ${nombre} fuera de rango (${String(valor)}).`,
        indice,
      });
    }
  }
  if (esProbabilidadValida(pb) && esProbabilidadValida(pm) && Math.abs(pb + pm - 1) > 0.01) {
    issues.push({
      codigo: 'probabilidad_suma',
      mensaje: `${etiqueta}: las puntuaciones benigna (${String(pb)}) y maligna (${String(pm)}) no suman 1.`,
      indice,
    });
  }
  if (
    nodulo.clase === 'benigno' &&
    esProbabilidadValida(pm) &&
    esProbabilidadValida(pb) &&
    pm > pb
  ) {
    issues.push({
      codigo: 'clase_probabilidad_contradictoria',
      mensaje: `${etiqueta}: clase benigna con probabilidad maligna mayor (${String(pm)} > ${String(pb)}).`,
      indice,
    });
  }
  if (
    nodulo.clase === 'maligno' &&
    esProbabilidadValida(pb) &&
    esProbabilidadValida(pm) &&
    pb > pm
  ) {
    issues.push({
      codigo: 'clase_probabilidad_contradictoria',
      mensaje: `${etiqueta}: clase maligna con probabilidad benigna mayor (${String(pb)} > ${String(pm)}).`,
      indice,
    });
  }
  const caja = nodulo.caja;
  const campos = caja ? [caja.x, caja.y, caja.w, caja.h] : [];
  const todosNulos = campos.length === 4 && campos.every((valor) => valor === null);
  const dimensionesValidas = esNumeroFinito(ancho) && ancho > 0 && esNumeroFinito(alto) && alto > 0;
  if (todosNulos) return;
  if (campos.length !== 4 || campos.some((valor) => !esNumeroFinito(valor))) {
    issues.push({
      codigo: 'geometria_incompleta',
      mensaje: `${etiqueta}: geometría de caja incompleta (${campos.map(String).join(', ')}).`,
      indice,
    });
    return;
  }
  if (!dimensionesValidas) return;
  const [x, y, w, h] = campos as number[];
  if (w! <= 0 || h! <= 0 || x! < 0 || y! < 0) {
    issues.push({
      codigo: 'geometria_incompleta',
      mensaje: `${etiqueta}: geometría de caja inválida (x ${x}, y ${y}, ancho ${w}, alto ${h}).`,
      indice,
    });
    return;
  }
  if (x! + w! > ancho || y! + h! > alto) {
    issues.push({
      codigo: 'geometria_fuera_marco',
      mensaje: `${etiqueta}: caja fuera del marco (${x}, ${y}, ${w}×${h} en ${ancho}×${alto}).`,
      indice,
    });
  }
}
