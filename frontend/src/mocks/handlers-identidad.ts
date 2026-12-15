import { http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';
import { buscarIdentidadesSinteticas, identidadSintetica } from './pacientes-identidad';

type Demorar = () => Promise<void>;
type RespuestaError = (escenario: EscenarioApi, detalle: string) => Response | null;

const BUSCAR_IDENTIDAD = /\/(?:api\/)?pacientes\/buscar-identidad(?:\?.*)?$/;
const IDENTIDAD_PACIENTE = /\/(?:api\/)?pacientes\/[^/?]+\/identidad(?:\?.*)?$/;

function errorSintetico(codigo: string, mensaje: string, status: number) {
  return HttpResponse.json(
    { error: { code: codigo, message: mensaje }, request_id: 'req-demo-msw' },
    { status },
  );
}

/** Búsqueda clínica e identidad sintéticas: sin PII real y con los mismos estados de error. */
export function crearHandlersIdentidad(
  escenario: EscenarioApi,
  demorar: Demorar,
  respuestaError: RespuestaError,
) {
  return [
    http.post(BUSCAR_IDENTIDAD, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'validacion')
        return errorSintetico('validation_error', 'Consulta inválida', 422);
      const cuerpo = (await request.json().catch(() => ({}))) as {
        tipo?: string;
        consulta?: string;
        incluir_archivados?: boolean;
        limite?: number;
        desplazamiento?: number;
      };
      if (
        (cuerpo.tipo !== 'nombre' && cuerpo.tipo !== 'documento') ||
        typeof cuerpo.consulta !== 'string'
      ) {
        return errorSintetico('validation_error', 'Consulta inválida', 422);
      }
      if (escenario === 'vacio')
        return HttpResponse.json({ total: 0, incompleta: false, items: [] });
      return HttpResponse.json(
        buscarIdentidadesSinteticas(
          cuerpo.tipo,
          cuerpo.consulta,
          cuerpo.incluir_archivados === true,
          typeof cuerpo.limite === 'number' ? cuerpo.limite : 20,
          typeof cuerpo.desplazamiento === 'number' ? cuerpo.desplazamiento : 0,
        ),
      );
    }),
    http.get(IDENTIDAD_PACIENTE, async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      const segmentos = new URL(request.url).pathname.split('/').filter(Boolean);
      const identidad = identidadSintetica(segmentos.at(-2) ?? '');
      if (!identidad) return errorSintetico('not_found', 'Paciente no encontrado', 404);
      return HttpResponse.json(identidad);
    }),
  ];
}
