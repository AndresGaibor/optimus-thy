import { http, HttpResponse } from 'msw';
import { decisionDemoPara } from './medicos-p022';
import type { EscenarioApi } from './handlers';

type Demorar = () => Promise<void>;
type RespuestaError = (escenario: EscenarioApi, detalle: string) => Response | null;

function segmentoDeCaso(url: string): string {
  const partes = new URL(url).pathname.split('/').filter(Boolean);
  const indice = partes.indexOf('casos');
  return indice >= 0 ? (partes[indice + 1] ?? '') : '';
}

/** Decisiones sintéticas de la demo clínica; el POST conserva lo registrado en memoria. */
export function crearHandlersDecisionesClinicas(
  escenario: EscenarioApi,
  demorar: Demorar,
  respuestaError: RespuestaError,
  casosDemo: Set<string>,
) {
  const decisionesCreadas = new Map<
    string,
    {
      decision: string;
      resultado: string;
      resultado_corregido: string | null;
      observaciones: string | null;
      creado_en: string;
      autor: { id: string; rol: string };
    }
  >();
  const registrada = (inferenciaId: string) =>
    decisionesCreadas.get(inferenciaId) ?? decisionDemoPara(inferenciaId);
  const ruta = /\/(?:api\/)?casos\/[^/]+\/inferencias\/[^/]+\/decision(?:\?.*)?$/;

  return [
    http.get(ruta, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (!casosDemo.has(segmentoDeCaso(request.url))) return undefined;
      const partes = new URL(request.url).pathname.split('/').filter(Boolean);
      const inferenciaId = partes[partes.indexOf('inferencias') + 1] ?? '';
      const decision = registrada(inferenciaId);
      if (!decision) {
        return HttpResponse.json(
          { error: { code: 'decision_no_encontrada', message: 'Sin conclusión registrada.' } },
          { status: 404 },
        );
      }
      return HttpResponse.json(decision);
    }),
    http.post(ruta, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (!casosDemo.has(segmentoDeCaso(request.url))) return undefined;
      const partes = new URL(request.url).pathname.split('/').filter(Boolean);
      const inferenciaId = partes[partes.indexOf('inferencias') + 1] ?? '';
      const cuerpo = (await request.json().catch(() => null)) as {
        decision?: string;
        resultado_corregido?: string | null;
        observaciones?: string;
      } | null;
      if (!cuerpo?.decision) return undefined;
      if (registrada(inferenciaId)) {
        return HttpResponse.json(
          { error: { code: 'decision_existente', message: 'Ya existe' } },
          { status: 409 },
        );
      }
      const creada = {
        decision: cuerpo.decision,
        resultado: 'benigno',
        resultado_corregido:
          cuerpo.decision === 'corrige' ? (cuerpo.resultado_corregido ?? null) : null,
        observaciones: cuerpo.observaciones ?? null,
        creado_en: '2026-12-15T15:00:00Z',
        autor: { id: 'usr-flujo-demo', rol: 'doctor' },
      };
      decisionesCreadas.set(inferenciaId, creada);
      return HttpResponse.json(creada, { status: 201 });
    }),
  ];
}
