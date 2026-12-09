import { delay, http, HttpResponse } from 'msw';
import { crearHandlersCorreo } from './handlers-correo';
import { crearHandlersModelos } from './modelos';
import { crearHandlerTablero } from './tablero';
import { crearHandlersDatasets } from './datasets';
import { crearHandlerPredicciones } from './predicciones';
import { cambioFichaDemo, eventosConCambio, eventosOk, eventosVacios } from './auditoria';
import { resultadosOk, resultadosVacios } from './resultados';
import { cohortesDemo, erroresDemo, metricasDemo, modelosInvestigacionDemo } from './investigador';
import {
  casoDemo,
  consentimientosDemo,
  cronologiaDemo,
  fichaDemo,
  historialFichaDemo,
  imagenesDemo,
  inferenciasDemo,
} from './medicos';

/**
 * Handlers MSW con la forma real de contracts/openapi.json / backend.
 * - GET /auth/me       -> LoginResponse { usuario, roles, rol_activo, segundos_para_expirar }
 * - GET /pacientes     -> PacientesListOut { total, items: PacienteOut[] }
 * - GET /roles, /usuarios e /instituciones -> listados y matriz del contrato.
 */
export type EscenarioApi =
  | 'ok'
  | 'vacio'
  | 'cargando'
  | 'lento'
  | 'parcial'
  | 'validacion'
  | 'cambio'
  | 'noAutenticado'
  | 'sesionExpirada'
  | 'sinPermiso'
  | 'error';

export interface UsuarioOut {
  id: string;
  correo: string;
  nombre: string;
}

export interface IdentidadResponse {
  usuario: UsuarioOut;
  roles: string[];
  rol_activo: string | null;
  segundos_para_expirar: number | null;
}

export interface PacienteOut {
  id: string;
  codigo: string;
  creado_en: string;
  total_casos: number;
}

export interface PacientesListResponse {
  total: number;
  items: PacienteOut[];
}

export interface PermisoOut {
  codigo: string;
  descripcion: string | null;
}

export interface RolMatrizOut {
  id: string;
  nombre: string;
  descripcion: string | null;
  permisos: string[];
  asignables: string[];
}

export interface MatrizRolesResponse {
  roles: RolMatrizOut[];
  permisos: PermisoOut[];
}

export interface InstitucionOut {
  id: string;
  nombre: string;
}

/** Institución en la vista de administración (incluye estado y usuarios activos). */
export interface InstitucionAdminOut extends InstitucionOut {
  codigo: string;
  activa: boolean;
  usuarios_activos: number;
}

export interface UsuarioOutAdmin {
  id: string;
  correo: string;
  nombre: string | null;
  activo: boolean;
  institucion: InstitucionOut;
  roles: string[];
}

export interface UsuariosListResponse {
  total: number;
  items: UsuarioOutAdmin[];
}

export interface ErrorResponse {
  error: { code: string; message: string };
  request_id: string;
}

// Datos sintéticos (sin datos reales). Literales escalares puntuales con `as const`; arrays normales.
export const identidadOk: IdentidadResponse = {
  usuario: { id: 'usr-demo-001', correo: 'medico.demo@optimus.test', nombre: 'Médica Demo' },
  roles: ['medico', 'investigador'],
  rol_activo: 'medico',
  segundos_para_expirar: 3600,
};

export const pacientesOk: PacientesListResponse = {
  total: 3,
  items: [
    { id: 'pac-001', codigo: 'PAC-0001', creado_en: '2026-03-10T10:15:00Z', total_casos: 3 },
    { id: 'pac-002', codigo: 'PAC-0002', creado_en: '2026-04-22T08:40:00Z', total_casos: 1 },
    { id: 'pac-003', codigo: 'PAC-0003', creado_en: '2026-05-01T14:05:00Z', total_casos: 0 },
  ],
};

export const pacientesVacios: PacientesListResponse = { total: 0, items: [] };

export const matrizRolesOk: MatrizRolesResponse = {
  roles: [
    {
      id: 'rol-admin',
      nombre: 'admin',
      descripcion: 'Administración',
      permisos: [
        'usuarios:leer',
        'usuarios:escribir',
        'roles:gestionar',
        'pacientes:leer',
        'casos:leer',
        'inferencia:leer',
        'auditoria:leer',
        'datasets:gestionar',
      ],
      asignables: [],
    },
    {
      id: 'rol-medico',
      nombre: 'doctor',
      descripcion: 'Atención clínica',
      permisos: ['pacientes:leer', 'pacientes:escribir', 'casos:leer', 'inferencia:leer'],
      asignables: ['pacientes:leer', 'pacientes:escribir', 'casos:leer', 'inferencia:leer'],
    },
    {
      id: 'rol-investigador',
      nombre: 'researcher',
      descripcion: 'Investigación',
      permisos: ['casos:leer', 'datasets:gestionar'],
      asignables: ['casos:leer', 'datasets:gestionar'],
    },
  ],
  permisos: [
    { codigo: 'usuarios:leer', descripcion: 'Ver usuarios' },
    { codigo: 'usuarios:escribir', descripcion: 'Gestionar usuarios' },
    { codigo: 'roles:gestionar', descripcion: 'Gestionar roles y permisos' },
    { codigo: 'pacientes:leer', descripcion: 'Ver pacientes' },
    { codigo: 'pacientes:escribir', descripcion: 'Gestionar pacientes' },
    { codigo: 'casos:leer', descripcion: 'Ver casos' },
    { codigo: 'inferencia:leer', descripcion: 'Ver inferencias' },
    { codigo: 'auditoria:leer', descripcion: 'Ver bitácora' },
    { codigo: 'datasets:gestionar', descripcion: 'Gestionar conjuntos de datos' },
  ],
};

export const matrizRolesVacia: MatrizRolesResponse = { roles: [], permisos: [] };

export const institucionDemoOk: InstitucionOut = { id: 'inst-demo-1', nombre: 'Hospital Demo' };

export const institucionesAdminOk: InstitucionAdminOut[] = [
  {
    id: 'inst-demo-1',
    nombre: 'Hospital Demo',
    codigo: 'HOSP-DEMO',
    activa: true,
    usuarios_activos: 12,
  },
  {
    id: 'inst-demo-2',
    nombre: 'Clínica Norte',
    codigo: 'CLIN-NORTE',
    activa: true,
    usuarios_activos: 0,
  },
  {
    id: 'inst-demo-3',
    nombre: 'Laboratorio Sur',
    codigo: 'LAB-SUR',
    activa: false,
    usuarios_activos: 3,
  },
  {
    id: 'inst-demo-4',
    nombre: 'Centro de Imágenes Este',
    codigo: 'CIE-ESTE',
    activa: true,
    usuarios_activos: 0,
  },
];

// Datos sintéticos (sin datos reales).
export const usuariosOk: UsuarioOutAdmin[] = [
  {
    id: 'u-ana',
    correo: 'ana.garcia@example.test',
    nombre: 'Ana García',
    activo: true,
    institucion: institucionDemoOk,
    roles: ['admin'],
  },
  {
    id: 'u-luis',
    correo: 'luis.perez@example.test',
    nombre: 'Luis Pérez',
    activo: true,
    institucion: institucionDemoOk,
    roles: ['doctor'],
  },
  {
    id: 'u-maria',
    correo: 'maria.santos@example.test',
    nombre: 'María Santos',
    activo: true,
    institucion: { id: 'inst-demo-2', nombre: 'Clínica Norte' },
    roles: ['doctor'],
  },
  {
    id: 'u-carlos',
    correo: 'carlos.vega@example.test',
    nombre: 'Carlos Vega',
    activo: true,
    institucion: { id: 'inst-demo-3', nombre: 'Laboratorio Sur' },
    roles: ['researcher'],
  },
  {
    id: 'u-sofia',
    correo: 'sofia.mendez@example.test',
    nombre: 'Sofía Méndez',
    activo: false,
    institucion: institucionDemoOk,
    roles: ['doctor', 'researcher'],
  },
  {
    id: 'u-extremo',
    correo: 'prueba.api.1793854938@example.institucion-larga.test',
    nombre: 'Prueba de Integración Automática del Sistema',
    activo: false,
    institucion: { id: 'inst-larga', nombre: 'Hospital Universitario de la Sierra Central' },
    roles: ['admin', 'doctor', 'researcher'],
  },
];

export const usuariosVacios: UsuariosListResponse = { total: 0, items: [] };

export function errorApi(code: string, message: string, requestId = 'req-demo-msw'): ErrorResponse {
  return { error: { code, message }, request_id: requestId };
}

function respuestaError(escenario: EscenarioApi, detalleSinPermiso: string): Response | null {
  if (escenario === 'noAutenticado') {
    return HttpResponse.json<ErrorResponse>(errorApi('unauthenticated', 'No autenticado'), {
      status: 401,
    });
  }
  if (escenario === 'sesionExpirada') {
    return HttpResponse.json<ErrorResponse>(errorApi('session_expired', 'Sesión expirada'), {
      status: 401,
    });
  }
  if (escenario === 'sinPermiso') {
    return HttpResponse.json<ErrorResponse>(errorApi('forbidden', detalleSinPermiso), {
      status: 403,
    });
  }
  if (escenario === 'error') {
    return HttpResponse.json<ErrorResponse>(errorApi('internal_error', 'Error interno simulado'), {
      status: 500,
    });
  }
  return null;
}

// Acepta el prefijo /api de desarrollo y la URL directa usada por Vitest.
const API = {
  identidad: /\/(?:api\/)?auth\/me(?:\?.*)?$/,
  pacientes: /\/(?:api\/)?pacientes(?:\?.*)?$/,
  roles: /\/(?:api\/)?roles(?:\?.*)?$/,
  usuarios: /\/(?:api\/)?usuarios(?:\?.*)?$/,
  instituciones: /\/(?:api\/)?instituciones(?:\?.*)?$/,
  resultados: /\/(?:api\/)?resultados(?:\?.*)?$/,
  auditoria: /\/(?:api\/)?auditoria(?:\?.*)?$/,
  cambioAuditoria: /\/auditoria\/\d+\/cambio(?:\?.*)?$/,
  casoDemo: /\/(?:api\/)?casos\/demo(?:\?.*)?$/,
  imagenesDemo: /\/(?:api\/)?casos\/demo\/imagenes(?:\?.*)?$/,
  inferenciasDemo: /\/(?:api\/)?casos\/demo\/inferencias(?:\?.*)?$/,
  consentimientosDemo: /\/(?:api\/)?casos\/demo\/consentimientos(?:\?.*)?$/,
  fichaDemo: /\/(?:api\/)?casos\/demo\/ficha(?:\?.*)?$/,
  historialFichaDemo: /\/(?:api\/)?casos\/demo\/ficha\/historial(?:\?.*)?$/,
  cronologiaDemo: /\/(?:api\/)?casos\/demo\/cronologia(?:\?.*)?$/,
  metricasInvestigacion: /\/(?:api\/)?investigacion\/metricas(?:\?.*)?$/,
  modelosInvestigacion: /\/(?:api\/)?investigacion\/modelos(?:\?.*)?$/,
  cohortes: /\/(?:api\/)?cohortes(?:\?.*)?$/,
  erroresInvestigacion: /\/(?:api\/)?investigacion\/errores(?:\?.*)?$/,
};

// Handlers de datos (sin identidad). Reutilizable por flujos con sesión propia.
export function crearHandlersDatos(escenario: EscenarioApi = 'ok') {
  const demorar = async () => {
    if (escenario === 'cargando') await delay('infinite');
    if (escenario === 'lento') await delay(1500);
  };
  const resultadoCrear: HttpResponse<PacienteOut | ErrorResponse> =
    escenario === 'validacion'
      ? HttpResponse.json<PacienteOut | ErrorResponse>(
          errorApi('validation_error', 'Hay campos con errores'),
          {
            status: 422,
          },
        )
      : HttpResponse.json<PacienteOut | ErrorResponse>(
          {
            id: 'pac-004',
            codigo: 'PAC-0004',
            creado_en: '2026-06-01T09:00:00Z',
            total_casos: 0,
          },
          { status: 201 },
        );

  return [
    http.get<never, never, PacientesListResponse | ErrorResponse>(API.pacientes, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json<PacientesListResponse>(pacientesVacios);
      if (escenario === 'parcial') {
        return HttpResponse.json<PacientesListResponse>({ total: 45, items: pacientesOk.items });
      }
      return HttpResponse.json<PacientesListResponse>(pacientesOk);
    }),
    http.get(API.auditoria, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json(eventosVacios);
      if (escenario === 'cambio') return HttpResponse.json(eventosConCambio);

      const parametros = new URL(request.url).searchParams;
      const usuario = parametros.get('usuario');
      const accion = parametros.get('accion');
      const recurso = parametros.get('recurso');
      const desde = parametros.get('desde');
      const hasta = parametros.get('hasta');
      const limite = Math.min(Number(parametros.get('limite') ?? 50) || 50, 100);
      const desplazamiento = Math.max(Number(parametros.get('desplazamiento') ?? 0) || 0, 0);

      const filtrados = eventosOk.items.filter((evento) => {
        const fecha = evento.ocurrido_en.slice(0, 10);
        return (
          (!usuario || evento.usuario_id === usuario) &&
          (!accion || evento.accion.startsWith(accion)) &&
          (!recurso || evento.entidad === recurso) &&
          (!desde || fecha >= desde) &&
          (!hasta || fecha <= hasta)
        );
      });
      return HttpResponse.json({
        total: filtrados.length,
        items: filtrados.slice(desplazamiento, desplazamiento + limite),
      });
    }),
    http.get(API.cambioAuditoria, async () => {
      await demorar();
      return HttpResponse.json(cambioFichaDemo);
    }),
    crearHandlerTablero(escenario),
    crearHandlerPredicciones(escenario, demorar),
    http.get(API.metricasInvestigacion, async ({ request }) => {
      await demorar();
      const modelo = new URL(request.url).searchParams.get('modelo');
      return HttpResponse.json(
        modelo ? metricasDemo.filter((fila) => fila.modelo.id === modelo) : metricasDemo,
      );
    }),
    http.get(API.modelosInvestigacion, async () => {
      await demorar();
      return HttpResponse.json(modelosInvestigacionDemo);
    }),
    http.get(API.cohortes, async () => {
      await demorar();
      return HttpResponse.json({ total: cohortesDemo.length, items: cohortesDemo });
    }),
    ...crearHandlersDatasets(escenario, demorar),
    http.get(API.erroresInvestigacion, async ({ request }) => {
      await demorar();
      const parametros = new URL(request.url).searchParams;
      const tipo = parametros.get('tipo') ?? 'todos';
      const modelo = parametros.get('modelo');
      const items = erroresDemo.items.filter(
        (item) =>
          (tipo === 'todos' || item.tipo === tipo) && (!modelo || item.modelo.id === modelo),
      );
      return HttpResponse.json({
        total: items.length,
        falsos_positivos: items.filter((item) => item.tipo === 'falso_positivo').length,
        falsos_negativos: items.filter((item) => item.tipo === 'falso_negativo').length,
        items,
      });
    }),
    http.get(API.resultados, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json(resultadosVacios);
      return HttpResponse.json(resultadosOk);
    }),
    http.get(API.casoDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      return HttpResponse.json(casoDemo);
    }),
    http.get(API.imagenesDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json({ total: 0, items: [] });
      return HttpResponse.json({ total: imagenesDemo.length, items: imagenesDemo });
    }),
    http.get(API.inferenciasDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json({ total: 0, items: [] });
      return HttpResponse.json({ total: inferenciasDemo.length, items: inferenciasDemo });
    }),
    http.get(API.consentimientosDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      return HttpResponse.json({
        total: consentimientosDemo.length,
        items: consentimientosDemo,
      });
    }),
    http.get(API.historialFichaDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      return HttpResponse.json({ items: historialFichaDemo });
    }),
    http.get(API.fichaDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      return HttpResponse.json(fichaDemo);
    }),
    http.get(API.cronologiaDemo, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      return HttpResponse.json({ items: cronologiaDemo });
    }),
    http.get<never, never, MatrizRolesResponse | ErrorResponse>(API.roles, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json<MatrizRolesResponse>(matrizRolesVacia);
      return HttpResponse.json<MatrizRolesResponse>(matrizRolesOk);
    }),
    http.post<never, never, PacienteOut | ErrorResponse>(API.pacientes, () => resultadoCrear),
    http.get<never, never, UsuariosListResponse | ErrorResponse>(API.usuarios, async () => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json<UsuariosListResponse>(usuariosVacios);
      return HttpResponse.json<UsuariosListResponse>({
        total: usuariosOk.length,
        items: usuariosOk,
      });
    }),
    http.get<never, never, InstitucionAdminOut[] | ErrorResponse>(
      API.instituciones,
      async ({ request }) => {
        const error = respuestaError(escenario, 'Permiso insuficiente');
        if (error) return error;
        await demorar();
        if (escenario === 'vacio') return HttpResponse.json<InstitucionAdminOut[]>([]);
        const incluirInactivas = new URL(request.url).searchParams.get('incluir_inactivas');
        const lista =
          incluirInactivas === 'true'
            ? institucionesAdminOk
            : institucionesAdminOk.filter((institucion) => institucion.activa);
        return HttpResponse.json<InstitucionAdminOut[]>(lista);
      },
    ),
    ...crearHandlersModelos(escenario),
    ...crearHandlersCorreo(escenario, demorar, (detalle) => respuestaError(escenario, detalle)),
  ];
}

export function crearHandlers(escenario: EscenarioApi = 'ok') {
  const demorar = async () => {
    if (escenario === 'cargando') await delay('infinite');
    if (escenario === 'lento') await delay(1500);
  };
  return [
    http.get<never, never, IdentidadResponse | ErrorResponse>(API.identidad, async () => {
      const error = respuestaError(escenario, 'No autenticado o sin permiso');
      if (error) return error;
      await demorar();
      return HttpResponse.json<IdentidadResponse>(identidadOk);
    }),
    ...crearHandlersDatos(escenario),
  ];
}

// Conjunto base usado por defecto (ok).
export const handlers = crearHandlers('ok');
