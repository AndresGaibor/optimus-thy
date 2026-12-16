import { http, HttpResponse } from 'msw';
import type { CasoDetalle } from '../api/casos';
import type { Consentimiento } from '../api/consentimientos';
import type { EstadoFicha, Ficha, VersionFicha } from '../api/fichas';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia } from '../api/resultados';
import type { CasoResumen, PacienteDetalle } from '../api/pacientes';
import {
  casoDemo,
  consentimientosDemo,
  cronologiaDemo,
  fichaDemo,
  historialFichaDemo,
  imagenesDemo,
  inferenciasDemo,
} from './medicos';
import {
  imagenDeCaso,
  inferenciasMultiplesDemo,
  inferenciaSinNoduloDemo,
  inferenciaTresNodulosDemo,
  inferenciaGeometriaDemo,
  pacienteDetalleDemo,
} from './medicos-escenarios';
import { casosP022, imagenesDelCasoP022, inferenciasDelCasoP022 } from './medicos-p022';
import { crearHandlersDecisionesClinicas } from './decisiones-clinicas';
import { identidadesSinteticas } from './pacientes-identidad';
import type { EscenarioApi } from './handlers';

type Demorar = () => Promise<void>;
type RespuestaError = (escenario: EscenarioApi, detalle: string) => Response | null;

function fichaTransicion(estado: EstadoFicha, cambios: Partial<EstadoFicha>): EstadoFicha {
  return { ...estado, ...cambios, version_actual: (estado.version_actual ?? 0) + 1 };
}

/**
 * Identificadores reservados a la demo del workspace clínico.
 *
 * Los handlers solo atienden estas rutas: cualquier otro caso, paciente o
 * trabajo queda sin responder para que la historia de Storybook que lo pide
 * use su propio handler en lugar de recibir datos ajenos.
 */
const PACIENTES_DEMO = new Set([
  'pac-001',
  'pac-003',
  'pac-treinta',
  'pac-sin-eco',
  'pac-sin-analisis',
  'pac-multiples',
]);
const CASOS_DEMO = new Set([
  'demo',
  'caso-sin-eco',
  'caso-sin-analisis',
  'caso-multiples',
  'caso-sin-nodulo',
  'caso-tres-nodulos',
  'caso-geometria',
  'caso-artefactos',
  'caso-notas-largas',
  'caso-desconocido',
  'caso-puntajes',
  'caso-parcial',
  'caso-divergencia',
  'caso-sin-original',
  'caso-imagenes',
  'caso-fuera-marco',
  'caso-pendiente-complejo',
  'caso-historial-minuto',
  'caso-30-ecografias',
  'caso-ficha-cerrada',
  'caso-ficha-parcial',
  'caso-ficha-vacia',
]);
const IMAGENES_DEMO = new Set([
  'img-1',
  'img-2',
  'img-3',
  'img-sin-analisis',
  'img-sin-nodulo',
  'img-tres',
  'img-geometria',
  'img-art-1',
  'img-art-2',
  'img-nota',
  'img-desc',
  'img-punt',
  'img-parcial',
  'img-div',
  'img-sin-original',
  'img-cuadrada',
  'img-pequena',
  'img-marcas',
  'img-retrato',
  'img-fuera',
  'img-complejo',
  'img-historial',
]);

function segmentoDeCaso(url: string): string {
  const partes = new URL(url).pathname.split('/').filter(Boolean);
  const indice = partes.indexOf('casos');
  return indice >= 0 ? (partes[indice + 1] ?? '') : '';
}

const CASO_TREINTA: CasoResumen = {
  id: 'caso-30-ecografias',
  codigo: 'CASO-30-ECOGRAFIAS',
  paciente_id: 'pac-treinta',
  paciente_codigo: 'PAC-0030',
  creado_en: '2026-11-21T09:00:00Z',
};

/** Detalle sintético del paciente de demo; cada caso permite capturar un estado real. */
function pacienteDemo(id: string, extras: CasoResumen[] = []): PacienteDetalle {
  if (id === 'pac-001') {
    const casos = [
      ...extras.filter((caso) => caso.paciente_id === id),
      ...pacienteDetalleDemo.casos,
      ...casosP022,
    ];
    return { ...pacienteDetalleDemo, total_casos: casos.length, casos };
  }
  if (id === 'pac-003') {
    const casos = extras.filter((caso) => caso.paciente_id === id);
    return {
      id,
      codigo: 'PAC-0003',
      creado_en: '2026-05-01T14:05:00Z',
      total_casos: casos.length,
      casos,
    };
  }
  if (id === 'pac-treinta') {
    const casos = [CASO_TREINTA, ...extras.filter((caso) => caso.paciente_id === id)];
    return {
      id,
      codigo: 'PAC-0030',
      creado_en: '2026-04-01T09:00:00Z',
      total_casos: casos.length,
      casos,
    };
  }
  const base = pacienteDetalleDemo.casos.filter((caso) =>
    id === 'pac-sin-eco'
      ? caso.id === 'caso-sin-eco'
      : id === 'pac-sin-analisis'
        ? caso.id === 'caso-sin-analisis'
        : id === 'pac-multiples'
          ? caso.id === 'caso-multiples'
          : caso.id === 'demo',
  );
  const casos = [...extras.filter((caso) => caso.paciente_id === id), ...base];
  return {
    ...pacienteDetalleDemo,
    id,
    codigo: id.toUpperCase().replaceAll('-', '_'),
    total_casos: casos.length,
    casos,
  };
}

function pacienteIdentidad(id: string, extras: CasoResumen[] = []): PacienteDetalle | null {
  const identidad = identidadesSinteticas.find((item) => item.id === id);
  if (!identidad) return null;
  const base = Array.from({ length: identidad.total_casos }, (_, indice) => ({
    id: `caso-${identidad.id}-${indice + 1}`,
    codigo: `CASO-${identidad.codigo}-${indice + 1}`,
    paciente_id: identidad.id,
    paciente_codigo: identidad.codigo,
    creado_en: '2026-11-18T10:00:00Z',
  }));
  const casos = [...extras.filter((caso) => caso.paciente_id === id), ...base];
  return {
    id: identidad.id,
    codigo: identidad.codigo,
    creado_en: '2026-03-10T10:15:00Z',
    total_casos: casos.length,
    casos,
    archivado_en: identidad.archivado_en,
  };
}

function imagenesDelCaso(casoId: string): ImagenCaso[] {
  const extra = imagenesDelCasoP022(casoId);
  if (extra) return extra;
  if (casoId === 'demo') return imagenesDemo;
  if (casoId === 'caso-sin-eco') return [];
  if (casoId === 'caso-sin-analisis') {
    return [imagenDeCaso(imagenesDemo[2]!, 'img-sin-analisis', casoId)];
  }
  if (casoId === 'caso-sin-nodulo') {
    return [imagenDeCaso(imagenesDemo[0]!, 'img-sin-nodulo', casoId)];
  }
  if (casoId === 'caso-tres-nodulos') {
    return [imagenDeCaso(imagenesDemo[1]!, 'img-tres', casoId)];
  }
  if (casoId === 'caso-geometria') {
    return [imagenDeCaso(imagenesDemo[1]!, 'img-geometria', casoId)];
  }
  if (casoId === 'caso-30-ecografias') {
    return Array.from({ length: 30 }, (_, indice) =>
      imagenDeCaso(imagenesDemo[indice % 2 === 0 ? 0 : 2]!, `img-treinta-${indice + 1}`, casoId),
    );
  }
  if (
    casoId === 'caso-ficha-cerrada' ||
    casoId === 'caso-ficha-parcial' ||
    casoId === 'caso-ficha-vacia'
  ) {
    return [];
  }
  return [imagenDeCaso(imagenesDemo[0]!, 'img-1', casoId)];
}

function inferenciasDelCaso(casoId: string): Inferencia[] {
  const extra = inferenciasDelCasoP022(casoId);
  if (extra) return extra;
  if (casoId === 'demo') return inferenciasDemo;
  if (casoId === 'caso-sin-analisis') return [];
  if (casoId === 'caso-multiples') return inferenciasMultiplesDemo;
  if (casoId === 'caso-sin-nodulo') return [inferenciaSinNoduloDemo];
  if (casoId === 'caso-tres-nodulos') return [inferenciaTresNodulosDemo];
  if (casoId === 'caso-geometria') return [inferenciaGeometriaDemo];
  return [];
}

export function crearHandlersClinicos(
  escenario: EscenarioApi,
  demorar: Demorar,
  respuestaError: RespuestaError,
) {
  let trabajoImagenId: string | null = null;
  let trabajoCasoId: string | null = null;
  let secuenciaCaso = 0;
  const casosCreados = new Map<string, CasoResumen>();
  const casosPorClave = new Map<string, string>();
  const fichas = new Map<string, EstadoFicha>();
  const versionesFicha = new Map<string, VersionFicha[]>();
  const consentimientos = new Map<string, Consentimiento[]>([
    ['demo', consentimientosDemo.map((item) => ({ ...item }))],
  ]);
  let secuenciaConsentimiento = 0;

  const fichaVacia = (casoId: string): Ficha => ({
    caso_id: casoId,
    tsh: null,
    tsh_unidad: null,
    tsh_fecha: null,
    t3: null,
    t3_unidad: null,
    t3_fecha: null,
    t4: null,
    t4_unidad: null,
    t4_fecha: null,
    tamano_nodulo_mm: null,
    lateralidad: null,
    edad_anios: null,
    sexo: null,
    antecedente_familiar_cancer_tiroideo: null,
    composicion_nodulo: null,
    ecogenicidad: null,
    forma_nodulo: null,
    margenes_nodulo: null,
    focos_ecogenicos: null,
    tirads_puntaje: null,
    tirads: null,
    bethesda: null,
    resultado_histopatologico: null,
    estado_malignidad: null,
    cie10: null,
    tipo_diagnostico: null,
    tipo_consulta: null,
  });

  const fichaInicial = (casoId: string): EstadoFicha => {
    const existente = fichas.get(casoId);
    if (existente) return existente;
    const demo = structuredClone(fichaDemo);
    demo.caso_id = casoId;
    if (demo.ficha) demo.ficha.caso_id = casoId;
    let estado: EstadoFicha;
    if (casoId === 'caso-ficha-vacia') {
      estado = {
        caso_id: casoId,
        registrada: false,
        version_actual: 0,
        cerrada_en: null,
        cerrada_por_id: null,
        cerrada_por_nombre: null,
        ficha: null,
      };
    } else if (casoId === 'caso-ficha-cerrada') {
      estado = {
        ...demo,
        version_actual: 1,
        cerrada_en: '2026-12-09T10:00:00Z',
        cerrada_por_id: 'u-demo',
        cerrada_por_nombre: 'Médica Demo',
      };
    } else if (casoId === 'caso-ficha-parcial') {
      const parcial = fichaVacia(casoId);
      parcial.tsh = '2.300';
      parcial.tsh_unidad = 'µUI/mL';
      parcial.sexo = 'femenino';
      parcial.antecedente_familiar_cancer_tiroideo = false;
      estado = {
        caso_id: casoId,
        registrada: true,
        version_actual: 1,
        cerrada_en: null,
        cerrada_por_id: null,
        cerrada_por_nombre: null,
        ficha: parcial,
      };
    } else if (casoId === 'demo') {
      estado = demo;
    } else {
      estado = {
        caso_id: casoId,
        registrada: false,
        version_actual: 0,
        cerrada_en: null,
        cerrada_por_id: null,
        cerrada_por_nombre: null,
        ficha: null,
      };
    }
    fichas.set(casoId, estado);
    versionesFicha.set(
      casoId,
      casoId === 'demo'
        ? structuredClone(historialFichaDemo)
        : estado.registrada && estado.ficha
          ? [
              {
                version: 1,
                creado_en: '2026-11-18T14:35:00Z',
                autor_id: 'usr-demo',
                autor_nombre: 'Médica Demo',
                campos_cambiados: ['tsh', 'sexo'],
                antes: null,
                despues: { tsh: estado.ficha.tsh, sexo: estado.ficha.sexo },
              },
            ]
          : [],
    );
    return estado;
  };

  const detalleCaso = (casoId: string): CasoDetalle | null => {
    const creado = casosCreados.get(casoId);
    if (creado) {
      return {
        ...casoDemo,
        id: creado.id,
        codigo: creado.codigo,
        paciente_id: creado.paciente_id,
        paciente_codigo: creado.paciente_codigo,
        creado_en: creado.creado_en,
        tiene_ficha: fichas.get(casoId)?.registrada ?? false,
        imagenes: 0,
        consentimientos: consentimientos.get(casoId)?.length ?? 0,
      };
    }
    if (!CASOS_DEMO.has(casoId)) return null;
    return {
      ...casoDemo,
      id: casoId,
      codigo: casoId === 'demo' ? casoDemo.codigo : casoId.toUpperCase(),
      tiene_ficha: casoId !== 'caso-ficha-vacia',
      imagenes: imagenesDelCaso(casoId).length,
      consentimientos: casoId === 'demo' ? (consentimientos.get(casoId)?.length ?? 0) : 0,
    };
  };
  const inferenciaGenerada = (): Inferencia | null => {
    if (!trabajoImagenId || !trabajoCasoId) return null;
    const base =
      inferenciasDemo.find((item) => item.imagen_id === trabajoImagenId) ??
      inferenciasDelCaso(trabajoCasoId)[0] ??
      inferenciasDemo[0]!;
    return {
      ...base,
      id: 'inf-trabajo-demo',
      imagen_id: trabajoImagenId,
      creado_en: '2026-12-15T12:00:00Z',
      revisada: false,
    };
  };

  return [
    http.post(/\/(?:api\/)?pacientes\/[^/?]+\/casos(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-2) ?? '';
      const extras = [...casosCreados.values()];
      const paciente = PACIENTES_DEMO.has(id)
        ? pacienteDemo(id, extras)
        : pacienteIdentidad(id, extras);
      if (!paciente) {
        return HttpResponse.json(
          { error: { code: 'not_found', message: 'No encontrado' }, request_id: 'req-demo-msw' },
          { status: 404 },
        );
      }
      if (paciente.archivado_en != null) {
        return HttpResponse.json(
          {
            error: { code: 'paciente_archivado', message: 'El paciente está archivado.' },
            request_id: 'req-demo-msw',
          },
          { status: 409 },
        );
      }
      const cuerpo = (await request.json().catch(() => null)) as {
        clave_idempotencia?: string;
      } | null;
      const clave = cuerpo?.clave_idempotencia;
      if (typeof clave === 'string') {
        const existente = casosPorClave.get(`${id}:${clave}`);
        const caso = existente ? casosCreados.get(existente) : undefined;
        if (caso) return HttpResponse.json(caso, { status: 201 });
      }
      secuenciaCaso += 1;
      const caso: CasoResumen = {
        id: `caso-creado-${secuenciaCaso}`,
        codigo: `CASO-CREADO-${String(secuenciaCaso).padStart(2, '0')}`,
        paciente_id: paciente.id,
        paciente_codigo: paciente.codigo,
        creado_en: '2026-12-15T17:00:00Z',
      };
      casosCreados.set(caso.id, caso);
      if (typeof clave === 'string') casosPorClave.set(`${id}:${clave}`, caso.id);
      return HttpResponse.json(caso, { status: 201 });
    }),
    http.get(/\/(?:api\/)?pacientes\/[^/?]+(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
      const extras = [...casosCreados.values()];
      if (PACIENTES_DEMO.has(id)) return HttpResponse.json(pacienteDemo(id, extras));
      const identidad = pacienteIdentidad(id, extras);
      if (!identidad) return undefined;
      return HttpResponse.json(identidad);
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/imagenes(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const items = escenario === 'vacio' ? [] : imagenesDelCaso(casoId);
      return HttpResponse.json({ total: items.length, items });
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/inferencias(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const generada = trabajoCasoId === casoId ? inferenciaGenerada() : null;
      const items =
        escenario === 'vacio'
          ? []
          : [...(generada ? [generada] : []), ...inferenciasDelCaso(casoId)];
      return HttpResponse.json({ total: items.length, items });
    }),
    ...crearHandlersDecisionesClinicas(escenario, demorar, respuestaError, CASOS_DEMO),
    http.get(/\/(?:api\/)?casos\/[^/]+\/ficha\/historial(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      fichaInicial(casoId);
      const items = versionesFicha.get(casoId) ?? [];
      return HttpResponse.json({ items });
    }),
    http.post(/\/(?:api\/)?casos\/[^/]+\/ficha\/cerrar(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const siguiente = fichaTransicion(fichaInicial(casoId), {
        cerrada_en: '2026-12-15T17:00:00Z',
        cerrada_por_id: 'usr-flujo-demo',
        cerrada_por_nombre: 'Médica Demo',
      });
      fichas.set(casoId, siguiente);
      return HttpResponse.json(siguiente);
    }),
    http.post(/\/(?:api\/)?casos\/[^/]+\/ficha\/reabrir(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const siguiente = fichaTransicion(fichaInicial(casoId), {
        cerrada_en: null,
        cerrada_por_id: null,
        cerrada_por_nombre: null,
      });
      fichas.set(casoId, siguiente);
      return HttpResponse.json(siguiente);
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/ficha(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      return HttpResponse.json(fichaInicial(casoId));
    }),
    http.patch(/\/(?:api\/)?casos\/[^/]+\/ficha(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const estado = fichaInicial(casoId);
      if (estado.cerrada_en !== null) {
        return HttpResponse.json(
          { error: { code: 'ficha_cerrada', message: 'La ficha está cerrada.' } },
          { status: 409 },
        );
      }
      const cuerpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const versionEsperada = cuerpo.version_esperada;
      delete cuerpo.version_esperada;
      if (typeof versionEsperada === 'number' && versionEsperada !== estado.version_actual) {
        return HttpResponse.json(
          {
            error: {
              code: 'version_conflict',
              message: 'La ficha cambió en otra sesión. Recarga antes de guardar.',
            },
            request_id: 'req-demo-msw',
          },
          { status: 409 },
        );
      }
      const fichaActual = estado.ficha ?? fichaVacia(casoId);
      const campos = Object.keys(cuerpo).filter((campo) => campo in fichaActual);
      if (campos.length === 0) return HttpResponse.json(estado);
      const antes = Object.fromEntries(
        campos.map((campo) => [
          campo,
          fichaActual[campo as keyof Ficha] == null
            ? null
            : String(fichaActual[campo as keyof Ficha]),
        ]),
      );
      const siguienteFicha = { ...fichaActual, ...cuerpo } as Ficha;
      if (
        siguienteFicha.estado_malignidad === 'maligno' &&
        siguienteFicha.bethesda !== 'V' &&
        siguienteFicha.bethesda !== 'VI' &&
        siguienteFicha.resultado_histopatologico !== 'maligno'
      ) {
        return HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message:
                'estado de malignidad: se requiere Bethesda V o VI o histopatología maligna para maligno.',
            },
            request_id: 'req-demo-msw',
          },
          { status: 422 },
        );
      }
      const versiones = versionesFicha.get(casoId) ?? [];
      const siguienteVersion =
        Math.max(estado.version_actual ?? 0, ...versiones.map((item) => item.version)) + 1;
      const version: VersionFicha = {
        version: siguienteVersion,
        creado_en: '2026-12-15T17:00:00Z',
        autor_id: 'usr-flujo-demo',
        autor_nombre: 'Médica Demo',
        campos_cambiados: campos,
        antes,
        despues: Object.fromEntries(
          campos.map((campo) => [
            campo,
            siguienteFicha[campo as keyof Ficha] == null
              ? null
              : String(siguienteFicha[campo as keyof Ficha]),
          ]),
        ),
      };
      versionesFicha.set(casoId, [version, ...versiones]);
      const siguiente: EstadoFicha = {
        ...estado,
        registrada: true,
        version_actual: siguienteVersion,
        ficha: siguienteFicha,
      };
      fichas.set(casoId, siguiente);
      return HttpResponse.json(siguiente);
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/consentimientos(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const items = escenario === 'vacio' ? [] : (consentimientos.get(casoId) ?? []);
      return HttpResponse.json({ total: items.length, items });
    }),
    http.post(/\/(?:api\/)?casos\/[^/]+\/consentimientos(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const cuerpo = (await request.json().catch(() => ({}))) as {
        base_legal?: string;
        version_texto?: string;
      };
      if (!cuerpo.version_texto || !/^[A-Za-z0-9._-]+$/.test(cuerpo.version_texto)) {
        return HttpResponse.json(
          { error: { code: 'validation_error', message: 'Versión del texto no válida.' } },
          { status: 422 },
        );
      }
      secuenciaConsentimiento += 1;
      const nuevo: Consentimiento = {
        id: `cons-p03-${secuenciaConsentimiento}`,
        caso_id: casoId,
        base_legal: cuerpo.base_legal ?? 'atencion_de_salud',
        version_texto: cuerpo.version_texto,
        otorgado_en: '2026-12-15T17:00:00Z',
        revocado_en: null,
        vigente: true,
      };
      consentimientos.set(casoId, [...(consentimientos.get(casoId) ?? []), nuevo]);
      return HttpResponse.json(nuevo, { status: 201 });
    }),
    http.post(
      /\/(?:api\/)?casos\/[^/]+\/consentimientos\/[^/]+\/revocar(?:\?.*)?$/,
      async ({ request }) => {
        const error = respuestaError(escenario, 'Permiso insuficiente');
        if (error) return error;
        await demorar();
        const partes = new URL(request.url).pathname.split('/').filter(Boolean);
        const casoId = partes[partes.indexOf('casos') + 1] ?? '';
        const consentimientoId = partes[partes.indexOf('consentimientos') + 1] ?? '';
        const lista = consentimientos.get(casoId) ?? [];
        const existente = lista.find((item) => item.id === consentimientoId);
        if (!existente) {
          return HttpResponse.json(
            { error: { code: 'not_found', message: 'No encontrado' } },
            { status: 404 },
          );
        }
        const revocado: Consentimiento = {
          ...existente,
          revocado_en: '2026-12-15T17:05:00Z',
          vigente: false,
        };
        consentimientos.set(
          casoId,
          lista.map((item) => (item.id === consentimientoId ? revocado : item)),
        );
        return HttpResponse.json(revocado);
      },
    ),
    http.get(/\/(?:api\/)?casos\/[^/]+\/cronologia(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId) && !casosCreados.has(casoId)) return undefined;
      const items = casoId === 'demo' ? cronologiaDemo : [];
      return HttpResponse.json({ total: items.length, items });
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      const detalle = detalleCaso(casoId);
      if (!detalle) return undefined;
      return HttpResponse.json(detalle);
    }),
    http.post(/\/(?:api\/)?trabajos(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      const cuerpo = (await request.json().catch(() => null)) as {
        imagen_id?: string;
        payload?: { imagen_id?: string };
      } | null;
      const imagenId = cuerpo?.imagen_id ?? cuerpo?.payload?.imagen_id;
      if (!imagenId || !IMAGENES_DEMO.has(imagenId)) return undefined;
      trabajoImagenId = imagenId;
      trabajoCasoId =
        [...CASOS_DEMO].find((casoId) =>
          imagenesDelCaso(casoId).some((imagen) => imagen.id === imagenId),
        ) ?? 'demo';
      await demorar();
      return HttpResponse.json(
        {
          id: 'trabajo-demo',
          tipo: 'inferencia',
          estado: escenario === 'error' ? 'error' : 'pendiente',
          inferencia_id: null,
          intentos: 0,
        },
        { status: 201 },
      );
    }),
    http.get(/\/(?:api\/)?trabajos\/[^/?]+(?:\?.*)?$/, async ({ request }) => {
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
      if (id !== 'trabajo-demo') return undefined;
      await demorar();
      const completado = (escenario as string) === 'trabajoCompletado';
      return HttpResponse.json({
        id: 'trabajo-demo',
        tipo: 'inferencia',
        estado:
          escenario === 'error' || escenario === 'trabajoError'
            ? 'error'
            : completado
              ? 'completado'
              : 'en_proceso',
        inferencia_id: completado && trabajoImagenId ? 'inf-trabajo-demo' : null,
        intentos: 1,
        max_intentos: 3,
        error_detalle:
          escenario === 'error' || escenario === 'trabajoError'
            ? 'imagen_no_parece_ecografia'
            : null,
      });
    }),
  ];
}
