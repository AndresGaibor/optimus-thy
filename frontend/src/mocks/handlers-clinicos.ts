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
]);
const IMAGENES_DEMO = new Set([
  'img-1',
  'img-2',
  'img-3',
  'img-sin-analisis',
  'img-sin-nodulo',
  'img-tres',
]);

function segmentoDeCaso(url: string): string {
  const partes = new URL(url).pathname.split('/').filter(Boolean);
  const indice = partes.indexOf('casos');
  return indice >= 0 ? (partes[indice + 1] ?? '') : '';
}

/** Detalle sintético del paciente de demo; cada caso permite capturar un estado real. */
function pacienteDemo(id: string): PacienteDetalle {
  if (id === 'pac-001') return pacienteDetalleDemo;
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

function imagenesDelCaso(casoId: string): ImagenCaso[] {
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
  return [
    http.get(/\/(?:api\/)?pacientes\/[^/?]+(?:\?.*)?$/, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
      if (!PACIENTES_DEMO.has(id)) return undefined;
      return HttpResponse.json(pacienteDemo(id));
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
      const items = escenario === 'vacio' ? [] : inferenciasDelCaso(casoId);
      return HttpResponse.json({ total: items.length, items });
    }),
    http.get(
      /\/(?:api\/)?casos\/[^/]+\/inferencias\/[^/]+\/decision(?:\?.*)?$/,
      async ({ request }) => {
        const error = respuestaError(escenario, 'Permiso insuficiente');
        if (error) return error;
        await demorar();
        const partes = new URL(request.url).pathname.split('/').filter(Boolean);
        if (!CASOS_DEMO.has(segmentoDeCaso(request.url))) return undefined;
        const inferenciaId = partes[partes.indexOf('inferencias') + 1] ?? '';
        if (inferenciaId === 'inf-2' || inferenciaId === 'inf-multi-1') {
          return HttpResponse.json(
            { error: { code: 'decision_no_encontrada', message: 'Sin conclusión registrada.' } },
            { status: 404 },
          );
        }
        return HttpResponse.json({
          decision: 'benigno',
          observaciones: 'Conclusión sintética para la demo; no es un caso clínico real.',
          creado_en: '2026-11-19T10:30:00Z',
          autor: { id: 'usr-demo', rol: 'doctor' },
        });
      },
    ),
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
      await demorar();
      return HttpResponse.json(
        {
          id: 'trabajo-demo',
          tipo: 'inferencia',
          estado: escenario === 'error' ? 'error' : 'pendiente',
          intentos: 0,
        },
        { status: 201 },
      );
    }),
    http.get(/\/(?:api\/)?trabajos\/[^/?]+(?:\?.*)?$/, async ({ request }) => {
      const id = new URL(request.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
      if (id !== 'trabajo-demo') return undefined;
      await demorar();
      return HttpResponse.json({
        id: 'trabajo-demo',
        tipo: 'inferencia',
        estado:
          escenario === 'error' || escenario === 'trabajoError'
            ? 'error'
            : (escenario as string) === 'trabajoCompletado'
              ? 'completado'
              : 'en_proceso',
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
