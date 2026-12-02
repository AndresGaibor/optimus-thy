import type { ConfiguracionCorreo, EntradaConfiguracion } from '../../api/correo';

/** Campos que el administrador puede editar y que determinan si hay cambios. */
export type CamposServidor = Pick<
  ConfiguracionCorreo,
  'host' | 'puerto' | 'seguridad' | 'usuario' | 'remitente' | 'remitente_nombre' | 'activo'
>;

/** Errores de validación por campo del formulario del servidor. */
export interface ErroresServidor {
  host?: string;
  puerto?: string;
  usuario?: string;
  remitente?: string;
  remitente_nombre?: string;
  password?: string;
}

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function comparable(datos: CamposServidor): CamposServidor {
  return {
    host: datos.host,
    puerto: datos.puerto,
    seguridad: datos.seguridad,
    usuario: datos.usuario,
    remitente: datos.remitente,
    remitente_nombre: datos.remitente_nombre ?? null,
    activo: datos.activo,
  };
}

function difieren(a: CamposServidor, b: CamposServidor): boolean {
  const anterior = comparable(a);
  const actual = comparable(b);
  return (Object.keys(anterior) as (keyof CamposServidor)[]).some(
    (campo) => anterior[campo] !== actual[campo],
  );
}

/**
 * Indica si el borrador difiere de la configuración guardada.
 *
 * Cuenta los campos editables del payload y el puerto tal como se escribe: vaciarlo o dejarlo
 * inválido es un cambio pendiente aunque el último número válido coincida. Una contraseña nueva
 * no vacía también cuenta; los metadatos informativos no hacen dirty el formulario.
 */
export function hayCambios(
  guardada: CamposServidor,
  borrador: CamposServidor,
  password: string,
  puertoTexto: string,
): boolean {
  return (
    password !== '' ||
    puertoTexto.trim() !== String(guardada.puerto) ||
    difieren(guardada, borrador)
  );
}

/**
 * Valida el borrador con los límites del contrato.
 *
 * `puertoTexto` conserva lo que el usuario escribió para permitir vaciarlo mientras edita; la
 * contraseña no se recorta nunca. Solo es obligatoria al activar el correo sin una guardada.
 */
export function validarServidor(
  datos: CamposServidor,
  puertoTexto: string,
  password: string,
  tienePasswordGuardada: boolean,
): ErroresServidor {
  const errores: ErroresServidor = {};

  if (datos.host.trim() === '') {
    errores.host = 'Indica el servidor SMTP.';
  } else if (datos.host.length > 255) {
    errores.host = 'El servidor no puede superar 255 caracteres.';
  }

  const puerto = puertoTexto.trim();
  const numero = Number(puerto);
  if (puerto === '') {
    errores.puerto = 'Indica el puerto.';
  } else if (!/^\d+$/.test(puerto) || !Number.isFinite(numero)) {
    errores.puerto = 'El puerto debe ser un número entero.';
  } else if (numero < 1 || numero > 65535) {
    errores.puerto = 'El puerto debe estar entre 1 y 65535.';
  }

  if (datos.usuario.trim() === '') {
    errores.usuario = 'Indica el usuario SMTP.';
  } else if (datos.usuario.length > 255) {
    errores.usuario = 'El usuario no puede superar 255 caracteres.';
  }

  if (datos.remitente.trim() === '') {
    errores.remitente = 'Indica el correo del remitente.';
  } else if (datos.remitente.length > 255) {
    errores.remitente = 'El correo del remitente no puede superar 255 caracteres.';
  } else if (!CORREO.test(datos.remitente)) {
    errores.remitente = 'Escribe un correo válido.';
  }

  if ((datos.remitente_nombre ?? '').length > 120) {
    errores.remitente_nombre = 'El nombre no puede superar 120 caracteres.';
  }

  if (password.length > 128) {
    errores.password = 'La contraseña no puede superar 128 caracteres.';
  } else if (datos.activo && !tienePasswordGuardada && password === '') {
    errores.password = 'La contraseña es obligatoria para activar el correo.';
  }

  return errores;
}

/** Payload del PUT: el mismo contrato de siempre, sin propiedades informativas. */
export function entradaDe(
  borrador: ConfiguracionCorreo,
  puertoTexto: string,
  password: string,
): EntradaConfiguracion {
  return {
    host: borrador.host,
    puerto: Number(puertoTexto.trim()),
    seguridad: borrador.seguridad,
    usuario: borrador.usuario,
    remitente: borrador.remitente,
    remitente_nombre: borrador.remitente_nombre ?? null,
    activo: borrador.activo,
    ...(password ? { password } : {}),
  };
}

/**
 * Decide qué hacer con la lectura posterior a una prueba.
 *
 * Con cambios pendientes conserva el borrador e informa de las diferencias externas; sin ellos,
 * sincroniza el borrador para que no quede desfasado.
 */
export function decidirRefresco(
  anterior: ConfiguracionCorreo | null,
  servidor: ConfiguracionCorreo,
  hayBorrador: boolean,
): { conservarBorrador: boolean; cambioExterno: boolean } {
  return {
    conservarBorrador: hayBorrador,
    cambioExterno: hayBorrador && anterior !== null && difieren(anterior, servidor),
  };
}
