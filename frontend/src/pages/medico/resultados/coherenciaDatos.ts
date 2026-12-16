import type { Inferencia } from '../../../api/resultados';
import { esProbabilidadValida } from '../resultadosFormato';
import { revisarNodulo } from './coherenciaNodulo';
import type { CoherenciaIssue, ResultadoCoherencia } from './coherenciaTipos';

export type { CoherenciaIssue, CodigoCoherencia, ResultadoCoherencia } from './coherenciaTipos';

const NOMBRES_CLASE: Record<string, string> = {
  benigno: 'benigno',
  maligno: 'maligno',
  sin_nodulo: 'sin nódulos detectados',
};

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

/** Valida integridad y contradicciones sin recalcular ni modificar la salida original. */
export function evaluarCoherenciaInferencia(inferencia: Inferencia): ResultadoCoherencia {
  const issues: CoherenciaIssue[] = [];
  const nodulos = Array.isArray(inferencia.nodulos) ? inferencia.nodulos : [];
  const resultadoConocido = inferencia.resultado in NOMBRES_CLASE;
  if (!resultadoConocido) {
    issues.push({
      codigo: 'resultado_desconocido',
      mensaje: `Resultado global no reconocido (${String(inferencia.resultado)}).`,
    });
  }
  if (inferencia.resultado !== 'sin_nodulo') {
    if (inferencia.confianza === null || inferencia.confianza === undefined) {
      issues.push({ codigo: 'confianza_invalida', mensaje: 'Falta la puntuación global.' });
    } else if (!esProbabilidadValida(inferencia.confianza)) {
      issues.push({
        codigo: 'confianza_invalida',
        mensaje: `Puntuación global fuera de rango (${String(inferencia.confianza)}).`,
      });
    }
  }
  if (inferencia.resultado === 'sin_nodulo' && nodulos.length > 0) {
    issues.push({
      codigo: 'sin_nodulo_con_nodulos',
      mensaje: `Resultado sin nódulos detectados pero se informaron ${nodulos.length} nódulo(s).`,
    });
  }
  if (inferencia.resultado !== 'sin_nodulo' && resultadoConocido && nodulos.length === 0) {
    issues.push({
      codigo: 'sin_detalle_nodulos',
      mensaje: 'Resultado con nódulos pero sin detalle por nódulo.',
    });
  }
  if (!inferencia.imagen_id || !inferencia.imagen_id.trim()) {
    issues.push({
      codigo: 'imagen_id_ausente',
      mensaje: 'Falta el identificador de la imagen de origen.',
    });
  }
  const ancho = inferencia.ancho;
  const alto = inferencia.alto;
  if (inferencia.resultado !== 'sin_nodulo') {
    const dimensionesValidas =
      esNumeroFinito(ancho) && ancho > 0 && esNumeroFinito(alto) && alto > 0;
    if (!dimensionesValidas) {
      issues.push({
        codigo: 'dimensiones_invalidas',
        mensaje: `Dimensiones de imagen incompletas o inválidas (${String(ancho)} × ${String(alto)}).`,
      });
    }
  }
  const vistos = new Set<number>();
  for (const nodulo of nodulos) {
    if (typeof nodulo.indice === 'number' && vistos.has(nodulo.indice)) {
      issues.push({
        codigo: 'indice_invalido',
        mensaje: `Índice de nódulo repetido (${nodulo.indice}).`,
        indice: nodulo.indice,
      });
    }
    if (typeof nodulo.indice === 'number') vistos.add(nodulo.indice);
    revisarNodulo(nodulo, ancho, alto, issues);
  }
  const nodulosCompletos = nodulos.every(
    (n) =>
      (n.clase === 'benigno' || n.clase === 'maligno') &&
      esProbabilidadValida(n.probabilidad_benigno) &&
      esProbabilidadValida(n.probabilidad_maligno),
  );
  if (
    resultadoConocido &&
    inferencia.resultado !== 'sin_nodulo' &&
    nodulos.length > 0 &&
    nodulosCompletos
  ) {
    const malignos = nodulos.filter((n) => n.clase === 'maligno');
    const esperado = malignos.length > 0 ? 'maligno' : 'benigno';
    if (inferencia.resultado !== esperado) {
      issues.push({
        codigo: 'agregado_global_incompatible',
        mensaje: `Resultado global ${NOMBRES_CLASE[inferencia.resultado]} incompatible con las clases de los nódulos (esperado: ${NOMBRES_CLASE[esperado]}).`,
      });
    }
    if (esProbabilidadValida(inferencia.confianza)) {
      const probabilidades =
        malignos.length > 0
          ? malignos.map((n) => n.probabilidad_maligno as number)
          : nodulos.map((n) => n.probabilidad_benigno as number);
      const esperada = Math.max(...probabilidades);
      if (Math.abs(inferencia.confianza - esperada) > 0.01) {
        issues.push({
          codigo: 'agregado_global_incompatible',
          mensaje: `Puntuación global (${String(inferencia.confianza)}) no coincide con la agregación de nódulos (${String(esperada)}).`,
        });
      }
    }
  }
  return { ok: issues.length === 0, issues };
}
