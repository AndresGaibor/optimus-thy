import { http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';
import type { ErrorResponse, PacientesListResponse } from './handlers';
import { identidadesSinteticas } from './pacientes-identidad';

/** Listado seudonimizado de demo; con `q` filtra códigos para probar la entrada por código. */
export function crearHandlerPacientes(
  escenario: EscenarioApi,
  demorar: () => Promise<void>,
  respuestaError: (escenario: EscenarioApi, detalle: string) => Response | null,
  pacientesOk: PacientesListResponse,
  pacientesVacios: PacientesListResponse,
) {
  return http.get<never, never, PacientesListResponse | ErrorResponse>(
    /\/(?:api\/)?pacientes(?:\?.*)?$/,
    async ({ request }) => {
      const error = respuestaError(escenario, 'Permiso insuficiente');
      if (error) return error;
      await demorar();
      if (escenario === 'vacio') return HttpResponse.json<PacientesListResponse>(pacientesVacios);
      if (escenario === 'parcial') {
        return HttpResponse.json<PacientesListResponse>({ total: 45, items: pacientesOk.items });
      }
      const q = new URL(request.url).searchParams.get('q')?.trim().toLowerCase();
      if (!q) return HttpResponse.json<PacientesListResponse>(pacientesOk);
      const base = pacientesOk.items.filter((item) => item.codigo.toLowerCase().includes(q));
      const extra = identidadesSinteticas
        .filter(
          (item) =>
            item.codigo !== 'PAC-SINID' &&
            item.codigo.toLowerCase().includes(q) &&
            !base.some((existente) => existente.id === item.id),
        )
        .map((item) => ({
          id: item.id,
          codigo: item.codigo,
          creado_en: '2026-03-10T10:15:00Z',
          total_casos: item.total_casos,
        }));
      const items = [...base, ...extra].sort((a, b) => a.codigo.localeCompare(b.codigo));
      return HttpResponse.json<PacientesListResponse>({ total: items.length, items });
    },
  );
}
