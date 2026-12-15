import { http, HttpResponse } from 'msw';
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

// Solo existe en la demo local: permite a las pruebas de aceptación simular fallos de recursos.
function falloRecurso(fragmento: string, estado: number | 'error'): void {
  const coincidencia = new RegExp(fragmento);
  worker.use(
    http.all(coincidencia, () =>
      estado === 'error' ? HttpResponse.error() : new HttpResponse(null, { status: estado }),
    ),
  );
}

/** Instala un fallo de recurso antes del primer render para que las miniaturas no lo cacheen. */
export function instalarFalloDemoDesdeUrl(): void {
  const parametros = new URLSearchParams(window.location.search);
  const fallo = parametros.get('fallo-recurso');
  if (!fallo) return;
  const [fragmento, modo] = fallo.split(':');
  if (!fragmento) return;
  const estado = modo === '403' ? 403 : modo === '404' ? 404 : 'error';
  falloRecurso(fragmento, estado);
}

Object.assign(window, {
  __optimusFalloRecurso: falloRecurso,
  __optimusLimpiarFallos: () => worker.resetHandlers(),
});
