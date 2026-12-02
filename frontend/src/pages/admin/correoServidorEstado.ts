import type { ConfiguracionCorreo } from '../../api/correo';
import type { ErroresServidor } from './correoServidor';

/** Aviso de una operación del correo. */
export interface MensajeServidor {
  tipo: 'ok' | 'error';
  texto: string;
}

/** Estado del servidor: configuración guardada, borrador y resultado de las operaciones. */
export interface EstadoServidor {
  guardada: ConfiguracionCorreo | null;
  borrador: ConfiguracionCorreo | null;
  preset: 'gmail' | 'otro';
  password: string;
  puertoTexto: string;
  errores: ErroresServidor;
  mensaje: MensajeServidor | null;
  mensajePrueba: MensajeServidor | null;
  avisoExterno: string | null;
  avisoEstado: string | null;
  guardando: boolean;
  probando: boolean;
}

export const ESTADO_INICIAL: EstadoServidor = {
  guardada: null,
  borrador: null,
  preset: 'gmail',
  password: '',
  puertoTexto: '',
  errores: {},
  mensaje: null,
  mensajePrueba: null,
  avisoExterno: null,
  avisoEstado: null,
  guardando: false,
  probando: false,
};

export type AccionServidor =
  | { tipo: 'cargar'; servidor: ConfiguracionCorreo }
  | { tipo: 'cambiar'; parcial: Partial<ConfiguracionCorreo> }
  | { tipo: 'puerto'; texto: string }
  | { tipo: 'preset'; valor: 'gmail' | 'otro' }
  | { tipo: 'password'; valor: string }
  | { tipo: 'descartar' }
  | { tipo: 'guardando'; valor: boolean }
  | { tipo: 'guardado'; servidor: ConfiguracionCorreo }
  | { tipo: 'errorGuardado'; texto: string }
  | { tipo: 'errores'; errores: ErroresServidor }
  | { tipo: 'probando'; valor: boolean }
  | { tipo: 'mensajePrueba'; mensaje: MensajeServidor | null }
  | { tipo: 'avisoEstado'; texto: string | null }
  | {
      tipo: 'refresco';
      servidor: ConfiguracionCorreo;
      conservarBorrador: boolean;
      cambioExterno: boolean;
    };

const PRESET_GMAIL = { host: 'smtp.gmail.com', puerto: 587, seguridad: 'starttls' as const };

const AVISO_EXTERNO =
  'La configuración del servidor cambió mientras editabas. Revisa tus cambios y guarda o descarta el borrador.';

function conServidor(estado: EstadoServidor, servidor: ConfiguracionCorreo): EstadoServidor {
  return {
    ...estado,
    guardada: servidor,
    borrador: servidor,
    preset: servidor.host === PRESET_GMAIL.host ? 'gmail' : 'otro',
    puertoTexto: String(servidor.puerto),
  };
}

export function reducirServidor(estado: EstadoServidor, accion: AccionServidor): EstadoServidor {
  switch (accion.tipo) {
    case 'cargar':
      return conServidor(estado, accion.servidor);
    case 'cambiar':
      if (!estado.borrador) return estado;
      return { ...estado, borrador: { ...estado.borrador, ...accion.parcial } };
    case 'puerto': {
      const limpio = accion.texto.trim();
      return {
        ...estado,
        puertoTexto: accion.texto,
        borrador:
          estado.borrador && /^\d+$/.test(limpio)
            ? { ...estado.borrador, puerto: Number(limpio) }
            : estado.borrador,
      };
    }
    case 'preset': {
      if (accion.valor === 'otro' || !estado.borrador) return { ...estado, preset: accion.valor };
      const borrador = {
        ...estado.borrador,
        ...PRESET_GMAIL,
        remitente: estado.borrador.remitente || estado.borrador.usuario || '',
      };
      return {
        ...estado,
        preset: 'gmail',
        borrador,
        puertoTexto: String(PRESET_GMAIL.puerto),
      };
    }
    case 'password':
      return { ...estado, password: accion.valor };
    case 'descartar':
      if (!estado.guardada) return estado;
      return {
        ...conServidor(estado, estado.guardada),
        password: '',
        errores: {},
        avisoExterno: null,
      };
    case 'guardando':
      return { ...estado, guardando: accion.valor };
    case 'guardado':
      return {
        ...conServidor(estado, accion.servidor),
        password: '',
        errores: {},
        avisoExterno: null,
        mensaje: { tipo: 'ok', texto: 'Configuración guardada.' },
      };
    case 'errorGuardado':
      return { ...estado, mensaje: { tipo: 'error', texto: accion.texto } };
    case 'errores':
      return { ...estado, errores: accion.errores };
    case 'probando':
      return { ...estado, probando: accion.valor };
    case 'mensajePrueba':
      return { ...estado, mensajePrueba: accion.mensaje };
    case 'avisoEstado':
      return { ...estado, avisoEstado: accion.texto };
    case 'refresco':
      return accion.conservarBorrador
        ? {
            ...estado,
            guardada: accion.servidor,
            avisoEstado: null,
            avisoExterno: accion.cambioExterno ? AVISO_EXTERNO : estado.avisoExterno,
          }
        : { ...conServidor(estado, accion.servidor), avisoEstado: null, avisoExterno: null };
  }
}
