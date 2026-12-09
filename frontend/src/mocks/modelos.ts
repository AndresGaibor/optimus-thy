import { delay, http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';

interface ModeloOut {
  id: string;
  nombre: string;
  version: string;
  hash_pesos: string;
  ruta_pesos: string | null;
  activo: boolean;
  creado_en: string;
}

const MODELOS: ModeloOut[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    nombre: 'optimus-thy',
    version: '1.2.0',
    hash_pesos: 'a3f1c8d4e5b69270f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708',
    ruta_pesos: 'modelos/optimus-thy/1.2.0/pesos.keras',
    activo: true,
    creado_en: '2026-11-20T10:20:00Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    nombre: 'optimus-thy',
    version: '1.1.0',
    hash_pesos: 'b4e2d9c6f7a80381a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f70819',
    ruta_pesos: 'modelos/optimus-thy/1.1.0/pesos.keras',
    activo: false,
    creado_en: '2026-10-02T09:15:00Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    nombre: 'optimus-thy',
    version: '1.0.0',
    hash_pesos: 'c5f3e0d7a8b91492b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a',
    ruta_pesos: 'modelos/optimus-thy/1.0.0/pesos.keras',
    activo: false,
    creado_en: '2026-08-14T16:40:00Z',
  },
];

function respuestaError(escenario: EscenarioApi) {
  if (escenario === 'sinPermiso') {
    return HttpResponse.json(
      { error: { code: 'forbidden', message: 'Permiso insuficiente' }, request_id: 'demo' },
      { status: 403 },
    );
  }
  if (escenario === 'error') {
    return HttpResponse.json(
      { error: { code: 'internal_error', message: 'Error simulado' }, request_id: 'demo' },
      { status: 500 },
    );
  }
  if (escenario === 'noAutenticado' || escenario === 'sesionExpirada') {
    return HttpResponse.json(
      { error: { code: 'unauthenticated', message: 'No autenticado' }, request_id: 'demo' },
      { status: 401 },
    );
  }
  return null;
}

/** Listado y activación de modelos para el modo demostración. */
export function crearHandlersModelos(escenario: EscenarioApi = 'ok') {
  let modelos = MODELOS.map((modelo) => ({ ...modelo }));
  const demorar = async () => {
    if (escenario === 'lento') await delay(1000);
  };

  return [
    http.get(/\/modelos-ia(?:\?.*)?$/, async () => {
      const error = respuestaError(escenario);
      if (error) return error;
      await demorar();
      return HttpResponse.json(escenario === 'vacio' ? [] : modelos);
    }),
    http.post(/\/modelos-ia\/[^/]+\/activar$/, async ({ request }) => {
      const error = respuestaError(escenario);
      if (error) return error;
      if (escenario === 'vacio') {
        return HttpResponse.json(
          { error: { code: 'not_found', message: 'Modelo no encontrado' }, request_id: 'demo' },
          { status: 404 },
        );
      }
      const id = request.url.split('/').filter(Boolean).at(-2);
      const elegido = modelos.find((modelo) => modelo.id === id);
      if (!elegido) {
        return HttpResponse.json(
          { error: { code: 'not_found', message: 'Modelo no encontrado' }, request_id: 'demo' },
          { status: 404 },
        );
      }
      await demorar();
      modelos = modelos.map((modelo) => ({ ...modelo, activo: modelo.id === id }));
      return HttpResponse.json(modelos.find((modelo) => modelo.id === id));
    }),
  ];
}
