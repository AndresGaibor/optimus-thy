import { http, HttpResponse } from 'msw';
import type {
  ErrorAppDetalle,
  ErrorAppEstadisticas,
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
    severidad: 'error',
    componente: 'ui',
    codigo_http: null,
    codigo_error: 'render_error',
  },
  {
    huella: HUELLA_BACKEND,
    origen: 'backend',
    tipo: 'HTTP502',
    mensaje: 'Respuesta HTTP 502',
    ruta: '/reportes/inferencia',
    ocurrencias: 2,
    primera_en: '2026-06-09T09:00:00Z',
    ultima_en: '2026-06-10T11:30:00Z',
    resuelto: false,
    resuelto_en: null,
    severidad: 'error',
    componente: 'http',
    codigo_http: 502,
    codigo_error: 'upstream_error',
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
    severidad: 'warning',
    componente: 'recursos',
    codigo_http: null,
    codigo_error: 'resource_load_failed',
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

const CONTEXTOS: Record<string, Record<string, unknown>> = {
  [HUELLA_FRONTEND]: { componente: 'ResultadoNodulo', accion: 'render' },
  [HUELLA_BACKEND]: { trabajo_id: 'trabajo-demo-1', intentos: 2 },
  [HUELLA_RESUELTO]: { recurso: 'script' },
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
    usuario_nombre: indice === 0 ? 'Médico Demo' : null,
    rol: indice === 0 ? 'doctor' : null,
    resuelto: grupo.resuelto,
    severidad: grupo.severidad,
    componente: grupo.componente ?? null,
    codigo_http: grupo.codigo_http ?? null,
    codigo_error: grupo.codigo_error ?? null,
  }));
}

function detalleDe(grupo: ErrorAppGrupo): ErrorAppDetalle {
  return {
    ...grupo,
    traza: TRAZAS[grupo.huella] ?? null,
    request_id: grupo.origen === 'backend' ? 'req-demo-1' : null,
    metodo: grupo.origen === 'backend' ? 'GET' : null,
    usuario_id: 'usr-demo-001',
    usuario_nombre: 'Médico Demo',
    rol: grupo.origen === 'backend' ? 'doctor' : null,
    user_agent: 'Mozilla/5.0 (X11; Linux aarch64) DemoBrowser/1.0',
    version_app: '0.1.0',
    contexto: CONTEXTOS[grupo.huella] ?? null,
    ultimas_ocurrencias: ocurrenciasDe(grupo),
  };
}

function estadisticasDe(grupos: ErrorAppGrupo[]): ErrorAppEstadisticas {
  const resueltos = grupos.filter((grupo) => grupo.resuelto).length;
  const ocurrencias = grupos.reduce((suma, grupo) => suma + grupo.ocurrencias, 0);
  const porDia = Array.from({ length: 14 }, (_, indice) => {
    const fecha = new Date(Date.UTC(2026, 5, 11 - (13 - indice)));
    const total = indice >= 10 ? grupos.length - (indice % 2) : 0;
    const avisos =
      grupos.filter((grupo) => grupo.severidad === 'warning').length > 0 && total > 0 ? 1 : 0;
    return {
      fecha: fecha.toISOString().slice(0, 10),
      total,
      errores: Math.max(total - avisos, 0),
      avisos,
    };
  });
  return {
    pendientes: grupos.length - resueltos,
    resueltos,
    ocurrencias_24h: 3,
    ocurrencias_7d: ocurrencias,
    ocurrencias_totales: ocurrencias,
    por_dia: porDia,
    top_rutas: grupos
      .filter((grupo) => grupo.ruta)
      .map((grupo) => ({ etiqueta: grupo.ruta ?? '', total: grupo.ocurrencias }))
      .slice(0, 5),
    top_tipos: grupos
      .filter((grupo) => grupo.tipo)
      .map((grupo) => ({ etiqueta: grupo.tipo ?? '', total: grupo.ocurrencias }))
      .slice(0, 5),
  };
}

const API = {
  estadisticas: /\/observabilidad\/errores\/estadisticas(?:\?.*)?$/,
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
    http.get(API.estadisticas, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') {
        return HttpResponse.json<ErrorAppEstadisticas>({
          pendientes: 0,
          resueltos: 0,
          ocurrencias_24h: 0,
          ocurrencias_7d: 0,
          ocurrencias_totales: 0,
          por_dia: [],
          top_rutas: [],
          top_tipos: [],
        });
      }
      const grupos = GRUPOS.map((grupo) => ({
        ...grupo,
        resuelto: grupo.resuelto || resueltos.has(grupo.huella),
      }));
      return HttpResponse.json<ErrorAppEstadisticas>(estadisticasDe(grupos));
    }),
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
      const severidad = parametros.get('severidad');
      const componente = parametros.get('componente');
      const q = parametros.get('q')?.toLowerCase();
      const limite = Math.min(Number(parametros.get('limite') ?? 25) || 25, 100);
      const desplazamiento = Math.max(Number(parametros.get('desplazamiento') ?? 0) || 0, 0);
      const items = GRUPOS.map((grupo) => ({
        ...grupo,
        resuelto: grupo.resuelto || resueltos.has(grupo.huella),
      })).filter((grupo) => {
        if (origen && grupo.origen !== origen) return false;
        if (resuelto === 'true' && !grupo.resuelto) return false;
        if (resuelto === 'false' && grupo.resuelto) return false;
        if (severidad && grupo.severidad !== severidad) return false;
        if (componente && grupo.componente !== componente) return false;
        if (
          q &&
          ![grupo.mensaje, grupo.tipo, grupo.ruta, grupo.codigo_error]
            .filter(Boolean)
            .some((texto) => texto?.toLowerCase().includes(q))
        ) {
          return false;
        }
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
