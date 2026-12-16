import type { ErroresFicha, FormularioFicha } from './fichaFormulario';

/** Fecha local de hoy para el límite calendario de las tomas. */
export function fechaLocalHoy(fecha = new Date()): string {
  const ano = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Valida formatos operativos sin normalizar ni convertir los valores clínicos. */
export function validarFormularioFicha(valores: FormularioFicha): ErroresFicha {
  const errores: ErroresFicha = {};
  const numericos: Array<[keyof FormularioFicha, string]> = [
    ['tsh', 'TSH'],
    ['t3', 'T3'],
    ['t4', 'T4'],
    ['tamano_nodulo_mm', 'Tamaño del nódulo'],
  ];
  for (const [campo, etiqueta] of numericos) {
    const valor = (valores[campo] as string).trim();
    if (valor !== '' && (!Number.isFinite(Number(valor)) || Number(valor) < 0)) {
      errores[campo] = `${etiqueta}: ingresa un valor numérico igual o mayor que cero.`;
    }
  }

  const hoy = fechaLocalHoy();
  for (const campo of ['tsh_fecha', 't3_fecha', 't4_fecha'] as const) {
    const valor = valores[campo].trim();
    if (valor !== '' && (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || valor > hoy)) {
      errores[campo] = 'La fecha de toma no puede ser posterior a hoy.';
    }
  }

  const cie10 = valores.cie10.trim();
  if (cie10 !== '' && !/^[A-Z][0-9]{2}(?:\.[A-Z0-9]{1,4})?$/i.test(cie10)) {
    errores.cie10 = 'Ingresa un formato CIE-10 válido, como A00 o A00.0.';
  }
  if (valores.focos_ecogenicos.includes('ninguno') && valores.focos_ecogenicos.length > 1) {
    errores.focos_ecogenicos = '«Ninguno» no puede combinarse con otros focos ecogénicos.';
  }
  return errores;
}
