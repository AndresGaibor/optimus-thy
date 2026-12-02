import type { EntradaPlantilla, PlantillaCorreo } from '../../api/correo';
import { CAMPOS, verificarVariables } from './plantilla-marcadores';

export type ModoPlantilla = 'visual' | 'html';

/** Borrador editable: asunto compartido y los dos cuerpos posibles. */
export interface BorradorPlantilla {
  asunto: string;
  modo: ModoPlantilla;
  campos: Record<string, string>;
  html: string;
}

export type ErroresPlantilla = Partial<Record<string, string>>;

export type EstadoVista = 'vacia' | 'actualizando' | 'vigente' | 'desactualizada' | 'error';

export interface VistaCorreo {
  asunto: string;
  html: string;
}

/** Límites del contrato de la plantilla. */
export const LIMITES = { asunto: 200, campo: 400, html: 20000 } as const;

export const BORRADOR_VACIO: BorradorPlantilla = {
  asunto: '',
  modo: 'visual',
  campos: {},
  html: '',
};

/** Borrador inicial a partir de la plantilla guardada. */
export function borradorDe(fila: PlantillaCorreo): BorradorPlantilla {
  return {
    asunto: fila.asunto,
    modo: fila.modo,
    campos: { ...fila.campos },
    html: fila.html,
  };
}

/**
 * Hay cambios si difiere el asunto, el modo, el HTML o cualquiera de los cinco campos.
 *
 * Se comparan los dos borradores de cuerpo, no solo el modo activo: los dos son contenido
 * pendiente aunque el payload del guardado use uno solo.
 */
export function hayCambiosPlantilla(
  guardada: PlantillaCorreo | null,
  borrador: BorradorPlantilla,
): boolean {
  if (!guardada) return false;
  if (guardada.asunto !== borrador.asunto || guardada.modo !== borrador.modo) return true;
  if (guardada.html !== borrador.html) return true;
  return CAMPOS.some(
    (campo) => (guardada.campos?.[campo.clave] ?? '') !== (borrador.campos[campo.clave] ?? ''),
  );
}

/**
 * Cambios pendientes en el editor que no se guardarían con el modo activo.
 *
 * El payload solo lleva un cuerpo (campos o HTML); si el otro tiene cambios, guardar los
 * descarta sin que el servidor llegue a conocerlos.
 */
export function hayCambiosEnModoInactivo(
  guardada: PlantillaCorreo | null,
  borrador: BorradorPlantilla,
): boolean {
  if (!guardada) return false;
  if (borrador.modo === 'visual') return guardada.html !== borrador.html;
  return CAMPOS.some(
    (campo) => (guardada.campos?.[campo.clave] ?? '') !== (borrador.campos[campo.clave] ?? ''),
  );
}

/** Payload del contrato: en Diseño viajan asunto, modo y campos; en HTML, asunto, modo y html. */
export function entradaDePlantilla(borrador: BorradorPlantilla): EntradaPlantilla {
  return borrador.modo === 'visual'
    ? { asunto: borrador.asunto, modo: borrador.modo, campos: borrador.campos }
    : { asunto: borrador.asunto, modo: borrador.modo, html: borrador.html };
}

/**
 * Valida el borrador con los límites comprobados del contrato.
 *
 * En Diseño exige los cinco campos con texto; en HTML exige el documento. En ambos casos
 * comprueba que las variables existan, sin endurecer las reglas del servidor.
 */
export function validarPlantilla(borrador: BorradorPlantilla): ErroresPlantilla {
  const errores: ErroresPlantilla = {};
  const asunto = borrador.asunto.trim();

  if (!asunto) {
    errores.asunto = 'El asunto es obligatorio.';
  } else if (borrador.asunto.length > LIMITES.asunto) {
    errores.asunto = `El asunto no puede superar ${LIMITES.asunto} caracteres.`;
  } else {
    const variable = verificarVariables(borrador.asunto);
    if (variable) errores.asunto = variable;
  }

  if (borrador.modo === 'html') {
    if (!borrador.html.trim()) {
      errores.html = 'El contenido HTML es obligatorio.';
    } else if (borrador.html.length > LIMITES.html) {
      errores.html = `El HTML no puede superar ${LIMITES.html.toLocaleString('es-EC')} caracteres.`;
    } else {
      const variable = verificarVariables(borrador.html);
      if (variable) errores.html = variable;
    }
    return errores;
  }

  for (const campo of CAMPOS) {
    const valor = borrador.campos[campo.clave] ?? '';
    if (!valor.trim()) {
      errores[campo.clave] = 'Este campo es obligatorio.';
    } else if (valor.length > LIMITES.campo) {
      errores[campo.clave] = `No puede superar ${LIMITES.campo} caracteres.`;
    } else {
      const variable = verificarVariables(valor);
      if (variable) errores[campo.clave] = variable;
    }
  }
  return errores;
}

/**
 * Inserta el marcador reemplazando la selección y devuelve la posición del cursor.
 *
 * La selección se recorta al texto actual para que una posición recordada nunca escriba fuera.
 */
export function insertarVariable(
  texto: string,
  clave: string,
  inicio: number,
  fin: number,
): { texto: string; cursor: number } {
  const marcador = `{{${clave}}}`;
  const desde = Math.min(Math.max(inicio, 0), texto.length);
  const hasta = Math.min(Math.max(fin, desde), texto.length);
  return {
    texto: texto.slice(0, desde) + marcador + texto.slice(hasta),
    cursor: desde + marcador.length,
  };
}

/** Aviso, no bloqueo, cuando el HTML no lleva el enlace de recuperación. */
export function avisoEnlace(html: string): string | null {
  return /\{\{\s*enlace\s*\}\}/.test(html)
    ? null
    : 'El HTML no incluye {{enlace}}: revisa que el correo permita restablecer la contraseña.';
}
