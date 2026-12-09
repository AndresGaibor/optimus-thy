import { http, HttpResponse } from 'msw';
import type { EscenarioApi } from './handlers';
import type { PrediccionAuditada } from '../api/predicciones';

const MODELOS = [
  {
    id: '7f3a1c92-aaaa-bbbb-cccc-000000000001',
    nombre: 'Swin',
    version: '1.2.0',
    hash_pesos: 'b'.repeat(64),
  },
  {
    id: '7f3a1c92-aaaa-bbbb-cccc-000000000002',
    nombre: 'BGAU-Net',
    version: '0.9.4',
    hash_pesos: 'c'.repeat(64),
  },
] as const;

const RESULTADOS = ['benigno', 'maligno', 'sin_nodulo'] as const;
const DECISIONES = ['acepta', 'corrige', 'descarta', 'pendiente'] as const;
const ROLES = ['doctor', 'researcher', 'admin'] as const;

const AHORA = Date.now();

/**
 * Predicciones sintéticas con referencia clínica y diferencia derivada.
 * La diferencia solo depende de la decisión registrada, como el contrato real.
 */
export const prediccionesDemo: PrediccionAuditada[] = Array.from({ length: 36 }, (_, indice) => {
  const modelo = MODELOS[indice % MODELOS.length]!;
  const resultado = RESULTADOS[indice % RESULTADOS.length]!;
  const decision = DECISIONES[(indice + 1) % DECISIONES.length]!;
  const creado = new Date(AHORA - indice * 9 * 3_600_000 - (indice % 5) * 1_800_000);
  const casoNumero = 520 - indice;
  const pacienteNumero = 260 - indice;
  return {
    id: `prediccion-demo-${String(indice + 1).padStart(3, '0')}`,
    creado_en: creado.toISOString(),
    caso_id: `caso-demo-${casoNumero}`,
    caso_codigo: `CASO-0${casoNumero}`,
    paciente_codigo: `PAC-0${pacienteNumero}`,
    imagen: {
      id: `imagen-demo-${casoNumero}`,
      hash_sha256: `${String(indice + 1).padStart(2, '0')}${'e'.repeat(62)}`,
    },
    modelo,
    resultado,
    confianza:
      resultado === 'sin_nodulo' ? null : Number((0.58 + ((indice * 7) % 35) / 100).toFixed(2)),
    lanzado_por: { id: `usr-demo-${indice % 3}`, rol: ROLES[indice % ROLES.length]! },
    referencia_clinica:
      decision === 'pendiente'
        ? null
        : {
            decision,
            creado_en: new Date(creado.getTime() + 2 * 3_600_000).toISOString(),
          },
    diferencia:
      decision === 'pendiente' ? 'pendiente' : decision === 'acepta' ? 'coincide' : 'difiere',
  };
});

const RUTA = /\/(?:api\/)?investigacion\/predicciones(?:\?.*)?$/;

/** Handler del listado con filtros y paginación equivalentes al contrato real. */
export function crearHandlerPredicciones(escenario: EscenarioApi, demorar: () => Promise<void>) {
  return http.get(RUTA, async ({ request }) => {
    if (escenario === 'noAutenticado' || escenario === 'sesionExpirada') {
      return HttpResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (escenario === 'sinPermiso') {
      return HttpResponse.json({ error: 'Permiso insuficiente' }, { status: 403 });
    }
    if (escenario === 'error') {
      return HttpResponse.json({ error: 'Error interno' }, { status: 500 });
    }
    await demorar();
    if (escenario === 'vacio') return HttpResponse.json({ total: 0, items: [] });

    const parametros = new URL(request.url).searchParams;
    const desde = parametros.get('desde');
    const hasta = parametros.get('hasta');
    const resultado = parametros.get('resultado');
    const decision = parametros.get('decision');
    const caso = parametros.get('caso')?.toLowerCase();
    const modelo = parametros.get('modelo');
    const limite = Math.min(Math.max(Number(parametros.get('limite') ?? 25) || 25, 1), 100);
    const desplazamiento = Math.max(Number(parametros.get('desplazamiento') ?? 0) || 0, 0);

    const filtradas = prediccionesDemo.filter((prediccion) => {
      const fecha = prediccion.creado_en.slice(0, 10);
      return (
        (!desde || fecha >= desde) &&
        (!hasta || fecha <= hasta) &&
        (!resultado || prediccion.resultado === resultado) &&
        (!decision || (prediccion.referencia_clinica?.decision ?? 'pendiente') === decision) &&
        (!caso ||
          prediccion.caso_codigo.toLowerCase().includes(caso) ||
          prediccion.paciente_codigo.toLowerCase().includes(caso)) &&
        (!modelo || prediccion.modelo.id === modelo)
      );
    });
    return HttpResponse.json({
      total: filtradas.length,
      items: filtradas.slice(desplazamiento, desplazamiento + limite),
    });
  });
}
