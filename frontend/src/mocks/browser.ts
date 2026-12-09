import { setupWorker } from 'msw/browser';
import { crearHandlersFlujo, type OpcionesFlujo, type RolBackendFlujo } from './flujos';
import type { EscenarioApi } from './handlers';

const ESCENARIOS: Record<string, true> = {
  ok: true,
  vacio: true,
  cargando: true,
  lento: true,
  parcial: true,
  validacion: true,
  noAutenticado: true,
  sesionExpirada: true,
  sinPermiso: true,
  trabajoError: true,
  trabajoCompletado: true,
  error: true,
};

const ROLES: Record<string, RolBackendFlujo> = {
  doctor: 'doctor',
  admin: 'admin',
  researcher: 'researcher',
};

const NOMBRES: Record<RolBackendFlujo, string> = {
  doctor: 'Médica Demo',
  admin: 'Administración Demo',
  researcher: 'Investigación Demo',
};

function opcionesDesdeUrl(): OpcionesFlujo | undefined {
  const parametros = new URLSearchParams(window.location.search);
  const escenarioParam = parametros.get('escenario');
  const escenario =
    escenarioParam && ESCENARIOS[escenarioParam] ? (escenarioParam as EscenarioApi) : undefined;
  const rol = ROLES[parametros.get('rol') ?? ''];

  if (!rol) return escenario ? { escenario } : undefined;
  return {
    roles: [rol],
    rolActivo: rol,
    correo: `${rol}@demo.test`,
    nombre: NOMBRES[rol],
    ...(escenario ? { escenario } : {}),
  };
}

/**
 * Demo local sin backend: arranca en la pantalla de acceso y acepta cuentas
 * sintéticas (`medico@demo.test`, `admin@demo.test`, `dual@demo.test`) con
 * cualquier contraseña no vacía.
 *
 * Para capturas o depuración, `?rol=admin|doctor|researcher` inicia sesión
 * directamente y `?escenario=...` elige un estado de datos.
 */
export const worker = setupWorker(...crearHandlersFlujo(opcionesDesdeUrl()));
