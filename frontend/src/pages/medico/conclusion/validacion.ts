import {
  NOTA_MAXIMA,
  NOTA_MINIMA,
  RESULTADOS_CORREGIDOS,
  type CategoriaConclusion,
  type Errores,
  type ResultadoCorreccion,
} from './compartidos';

/** Copia los errores sin las claves indicadas. */
export function sinClavesErrores(previos: Errores, ...claves: Array<keyof Errores>): Errores {
  const copia = { ...previos };
  for (const clave of claves) delete copia[clave];
  return copia;
}

/** Errores de la conclusión antes de enviarla; vacío si es válida. */
export function validarConclusion(
  categoria: CategoriaConclusion | '',
  nota: string,
  resultadoCorregido: ResultadoCorreccion | '' = '',
  resultadoOriginal = '',
): Errores {
  const errores: Errores = {};
  if (!categoria) {
    errores.categoria = 'Selecciona una decisión sobre el resultado de IA.';
  }
  if (categoria === 'corrige') {
    if (!resultadoCorregido) {
      errores.resultadoCorregido = 'Selecciona la clasificación corregida por el profesional.';
    } else if (!RESULTADOS_CORREGIDOS.some((opcion) => opcion.valor === resultadoCorregido)) {
      errores.resultadoCorregido = 'Selecciona una clasificación admitida.';
    } else if (resultadoOriginal && resultadoCorregido === resultadoOriginal) {
      errores.resultadoCorregido =
        'La clasificación corregida debe ser distinta de la clasificación original de IA.';
    }
  }
  const limpia = nota.trim();
  if (!limpia) {
    errores.nota = 'Escribe una nota con tu criterio.';
  } else if (limpia.length < NOTA_MINIMA) {
    errores.nota = `La nota debe tener al menos ${NOTA_MINIMA} caracteres.`;
  } else if (limpia.length > NOTA_MAXIMA) {
    errores.nota = `La nota no puede superar ${NOTA_MAXIMA} caracteres.`;
  }
  return errores;
}
