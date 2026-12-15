import { http, HttpResponse } from 'msw';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia } from '../api/resultados';
import type { PacienteDetalle } from '../api/pacientes';
import { casoDemo, consentimientosDemo, imagenesDemo, inferenciasDemo } from './medicos';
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

/**
 * Identificadores reservados a la demo del workspace clínico.
 *
 * Los handlers solo atienden estas rutas: cualquier otro caso, paciente o
 * trabajo queda sin responder para que la historia de Storybook que lo pide
 * use su propio handler en lugar de recibir datos ajenos.
 */
const PACIENTES_DEMO = new Set(['pac-001', 'pac-sin-eco', 'pac-sin-analisis', 'pac-multiples']);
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

/** Detalle sintético del paciente de demo; cada caso permite capturar un estado real. */
function pacienteDemo(id: string): PacienteDetalle {
  if (id === 'pac-001') {
    const casos = [...pacienteDetalleDemo.casos, ...casosP022];
    return { ...pacienteDetalleDemo, total_casos: casos.length, casos };
  }
  const casos = pacienteDetalleDemo.casos.filter((caso) =>
    id === 'pac-sin-eco'
      ? caso.id === 'caso-sin-eco'
      : id === 'pac-sin-analisis'
        ? caso.id === 'caso-sin-analisis'
        : id === 'pac-multiples'
          ? caso.id === 'caso-multiples'
          : caso.id === 'demo',
  );
  return {
    ...pacienteDetalleDemo,
    id,
    codigo: id.toUpperCase().replaceAll('-', '_'),
    total_casos: casos.length,
    casos,
  };
}

function pacienteIdentidad(id: string): PacienteDetalle | null {
  const identidad = identidadesSinteticas.find((item) => item.id === id);
  if (!identidad) return null;
  const casos = Array.from({ length: identidad.total_casos }, (_, indice) => ({
    id: `caso-${identidad.id}-${indice + 1}`,
    codigo: `CASO-${identidad.codigo}-${indice + 1}`,
    paciente_id: identidad.id,
    paciente_codigo: identidad.codigo,
    creado_en: '2026-11-18T10:00:00Z',
  }));
  return {
    id: identidad.id,
    codigo: identidad.codigo,
    creado_en: '2026-03-10T10:15:00Z',
    total_casos: casos.length,
    casos,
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
    http.get(/\/(?:api\/)?pacientes\/[^/?]+(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
      if (PACIENTES_DEMO.has(id)) return HttpResponse.json(pacienteDemo(id));
      const identidad = pacienteIdentidad(id);
      if (!identidad) return undefined;
      return HttpResponse.json(identidad);
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/imagenes(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId)) return undefined;
      const items = escenario === 'vacio' ? [] : imagenesDelCaso(casoId);
      return HttpResponse.json({ total: items.length, items });
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+\/inferencias(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId)) return undefined;
      const generada = trabajoCasoId === casoId ? inferenciaGenerada() : null;
      const items =
        escenario === 'vacio'
          ? []
          : [...(generada ? [generada] : []), ...inferenciasDelCaso(casoId)];
      return HttpResponse.json({ total: items.length, items });
    }),
    ...crearHandlersDecisionesClinicas(escenario, demorar, respuestaError, CASOS_DEMO),
    http.get(/\/(?:api\/)?casos\/[^/]+\/consentimientos(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId)) return undefined;
      const items = casoId === 'demo' && escenario !== 'vacio' ? consentimientosDemo : [];
      return HttpResponse.json({ total: items.length, items });
    }),
    http.get(/\/(?:api\/)?casos\/[^/]+(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const casoId = segmentoDeCaso(request.url);
      if (!CASOS_DEMO.has(casoId)) return undefined;
      return HttpResponse.json({
        ...casoDemo,
        id: casoId,
        codigo: casoId === 'demo' ? casoDemo.codigo : casoId.toUpperCase(),
        imagenes: imagenesDelCaso(casoId).length,
      });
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
