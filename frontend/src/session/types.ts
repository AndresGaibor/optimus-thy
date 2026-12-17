import type { Role } from './roles';
import type { LoginChallenge } from '../api/auth';

export interface SessionUsuario {
  id: string;
  correo: string;
  nombre: string;
}

export interface SessionValue {
  estado: 'cargando' | 'anonimo' | 'autenticado';
  usuario: SessionUsuario | null;
  roles: Role[];
  rolActivo: Role | null;
  permisos: string[];
  debeCambiarPassword: boolean;
  notificarPasswordCambiada: () => void;
  login: (
    correo: string,
    password: string,
  ) => Promise<
    { ok: true; rol: Role } | { ok: false; mensaje: string; challenge?: LoginChallenge }
  >;
  /** Completa el segundo factor con un código TOTP o de recuperación. */
  verificarOtp: (
    desafio: string,
    codigo: string,
  ) => Promise<{ ok: true; rol: Role } | { ok: false; mensaje: string; codigo: string }>;
  logout: () => Promise<void>;
  cambiarRolActivo: (rol: Role) => Promise<void>;
  /** Aviso de HU-005: la sesión está por expirar por inactividad. */
  sesionPorExpirar: boolean;
  /** Renueva la actividad de la sesión; si ya expiró, pasa a anónimo. */
  renovarSesion: () => Promise<void>;
}
