/** Datos mínimos que pide el alta de un paciente. */
export interface FormularioAltaPaciente {
  nombres: string;
  apellidos: string;
  documento: string;
  fecha_nacimiento: string;
}

export type ErroresAltaPaciente = Partial<Record<keyof FormularioAltaPaciente, string>>;

export const FORMULARIO_ALTA_VACIO: FormularioAltaPaciente = {
  nombres: '',
  apellidos: '',
  documento: '',
  fecha_nacimiento: '',
};

function fechaCalendario(valor: string): Date | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) return null;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) {
    return null;
  }
  return fecha;
}

function hoyLocal(): Date {
  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

/**
 * Valida el alta con los límites existentes.
 *
 * El frontend conserva su patrón alfanumérico con guiones; OpenAPI también declara espacios y
 * puntos, discrepancia pendiente de verificar contra el backend. No se amplía unilateralmente.
 */
export function validarFormularioAlta(formulario: FormularioAltaPaciente): ErroresAltaPaciente {
  const errores: ErroresAltaPaciente = {};
  const nombres = formulario.nombres.trim();
  const apellidos = formulario.apellidos.trim();
  const documento = formulario.documento.trim();

  if (nombres === '') errores.nombres = 'El nombre es obligatorio.';
  else if (nombres.length > 120) errores.nombres = 'El nombre no puede superar los 120 caracteres.';

  if (apellidos === '') errores.apellidos = 'Los apellidos son obligatorios.';
  else if (apellidos.length > 120) {
    errores.apellidos = 'Los apellidos no pueden superar los 120 caracteres.';
  }

  if (documento === '') errores.documento = 'El documento es obligatorio.';
  else if (!/^[A-Za-z0-9-]{5,20}$/.test(documento)) {
    errores.documento = 'El documento debe tener entre 5 y 20 caracteres alfanuméricos o guiones.';
  }

  const fecha = fechaCalendario(formulario.fecha_nacimiento);
  if (formulario.fecha_nacimiento === '') {
    errores.fecha_nacimiento = 'La fecha de nacimiento es obligatoria.';
  } else if (!fecha) {
    errores.fecha_nacimiento = 'La fecha de nacimiento no es válida.';
  } else if (fecha > hoyLocal()) {
    errores.fecha_nacimiento = 'La fecha de nacimiento no puede ser futura.';
  } else if (fecha.getFullYear() < 1900) {
    errores.fecha_nacimiento = 'El año de nacimiento debe ser mayor o igual a 1900.';
  }

  return errores;
}
