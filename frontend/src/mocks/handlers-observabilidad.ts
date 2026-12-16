import { http, HttpResponse } from 'msw';
import type {
  ErrorAppDetalle,
  ErrorAppGrupo,
  ErrorAppLista,
  ErrorAppOcurrencia,
} from '../api/observabilidad';
import type { EscenarioApi } from './handlers';

type RespuestaError = (escenario: EscenarioApi, detalleSinPermiso: string) => Response | null;

const HUELLA_FRONTEND = 'a'.repeat(64);
const HUELLA_BACKEND = 'b'.repeat(64);
const HUELLA_RESUELTO = 'c'.repeat(64);

const GRUPOS: ErrorAppGrupo[] = [
  {
    huella: HUELLA_FRONTEND,
    origen: 'frontend',
    tipo: 'TypeError',
    mensaje: "No se pudo leer la propiedad 'resultado' de undefined",
    ruta: '/medico/casos/:id',
    ocurrencias: 4,
    primera_en: '2026-06-10T12:10:00Z',
    ultima_en: '2026-06-10T15:18:00Z',
    resuelto: false,
    resuelto_en: null,
  },
  {
    huella: HUELLA_BACKEND,
    origen: 'backend',
    tipo: 'RuntimeError',
    mensaje: 'Fallo al generar el reporte de inferencia',
    ruta: '/reportes/inferencia',
    ocurrencias: 2,
    primera_en: '2026-06-09T09:00:00Z',
    ultima_en: '2026-06-10T11:30:00Z',
    resuelto: false,
    resuelto_en: null,
  },
  {
    huella: HUELLA_RESUELTO,
    origen: 'frontend',
    tipo: 'ChunkLoadError',
    mensaje: 'Failed to fetch dynamically imported module: /assets/app-antiguo.js',
    ruta: '/administrador/tablero',
    ocurrencias: 1,
    primera_en: '2026-06-08T08:00:00Z',
    ultima_en: '2026-06-08T08:00:00Z',
    resuelto: true,
    resuelto_en: '2026-06-08T10:00:00Z',
  },
];

const TRAZAS: Record<string, string> = {
  [HUELLA_FRONTEND]:
    "TypeError: No se pudo leer la propiedad 'resultado' de undefined\n    at ResultadoNodulo (ResultadoNodulo.tsx:42:18)\n    at renderWithHooks (react-dom.js:1:1)",
  [HUELLA_BACKEND]:
    'Traceback (most recent call last):\n  File "app/reportes/inferencia.py", line 88, in generar\nRuntimeError: Fallo al generar el reporte de inferencia',
  [HUELLA_RESUELTO]:
    'ChunkLoadError: Failed to fetch dynamically imported module\n    at cargarModulo (AppRoutes.tsx:17:9)',
};

function ocurrenciasDe(grupo: ErrorAppGrupo): ErrorAppOcurrencia[] {
  return Array.from({ length: Math.min(grupo.ocurrencias, 4) }, (_, indice) => ({
    id: indice + 1,
    ocurrido_en: grupo.ultima_en,
    mensaje: grupo.mensaje,
    tipo: grupo.tipo,
    ruta: grupo.ruta,
    metodo: grupo.origen === 'backend' ? 'GET' : null,
    request_id: grupo.origen === 'backend' ? `req-demo-${indice + 1}` : null,
    usuario_id: indice === 0 ? 'usr-demo-001' : null,
    rol: indice === 0 ? 'doctor' : null,
    resuelto: grupo.resuelto,
  }));
}

function detalleDe(grupo: ErrorAppGrupo): ErrorAppDetalle {
  return {
    ...grupo,
    traza: TRAZAS[grupo.huella] ?? null,
    request_id: grupo.origen === 'backend' ? 'req-demo-1' : null,
    metodo: grupo.origen === 'backend' ? 'GET' : null,
    usuario_id: 'usr-demo-001',
    rol: grupo.origen === 'backend' ? 'doctor' : null,
    user_agent: 'Mozilla/5.0 (X11; Linux aarch64) DemoBrowser/1.0',
    ultimas_ocurrencias: ocurrenciasDe(grupo),
  };
}

const API = {
  lista: /\/(?:api\/)?observabilidad\/errores(?:\?.*)?$/,
  detalle: /\/observabilidad\/errores\/([0-9a-f]{64})(?:\?.*)?$/,
  resolver: /\/observabilidad\/errores\/([0-9a-f]{64})\/resolver(?:\?.*)?$/,
};

/** Errores sintéticos de la app para historias y demo local. */
export function crearHandlersObservabilidad(
  escenario: EscenarioApi,
  demorar: () => Promise<void>,
  respuestaError: RespuestaError,
) {
  const resueltos = new Set<string>();

  return [
    http.get(API.lista, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') {
        return HttpResponse.json<ErrorAppLista>({ total: 0, items: [] });
      }
      const parametros = new URL(request.url).searchParams;
      const origen = parametros.get('origen');
      const resuelto = parametros.get('resuelto');
      const limite = Math.min(Number(parametros.get('limite') ?? 25) || 25, 100);
      const desplazamiento = Math.max(Number(parametros.get('desplazamiento') ?? 0) || 0, 0);
      const items = GRUPOS.map((grupo) => ({
        ...grupo,
        resuelto: grupo.resuelto || resueltos.has(grupo.huella),
      })).filter((grupo) => {
        if (origen && grupo.origen !== origen) return false;
        if (resuelto === 'true' && !grupo.resuelto) return false;
        if (resuelto === 'false' && grupo.resuelto) return false;
        return true;
      });
      return HttpResponse.json<ErrorAppLista>({
        total: items.length,
        items: items.slice(desplazamiento, desplazamiento + limite),
      });
    }),
    http.get(API.detalle, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const huella =
        new URL(request.url).pathname.match(/\/observabilidad\/errores\/([0-9a-f]{64})/)?.[1] ?? '';
      const grupo = GRUPOS.find((item) => item.huella === huella);
      if (!grupo) {
        return HttpResponse.json(
          { error: { code: 'not_found', message: 'Error no encontrado' }, request_id: 'req-demo' },
          { status: 404 },
        );
      }
      const actualizado = { ...grupo, resuelto: grupo.resuelto || resueltos.has(grupo.huella) };
      return HttpResponse.json<ErrorAppDetalle>(detalleDe(actualizado));
    }),
    http.post(API.resolver, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const huella =
        new URL(request.url).pathname.match(/\/observabilidad\/errores\/([0-9a-f]{64})/)?.[1] ?? '';
      const grupo = GRUPOS.find((item) => item.huella === huella);
      if (!grupo) {
        return HttpResponse.json(
          { error: { code: 'not_found', message: 'Error no encontrado' }, request_id: 'req-demo' },
          { status: 404 },
        );
      }
      resueltos.add(huella);
      return HttpResponse.json({ huella, resueltos: grupo.ocurrencias });
    }),
  ];
}
