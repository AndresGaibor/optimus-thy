import { http, HttpResponse } from 'msw';
import type { CasoAnonimizado, Dataset } from '../api/datasets';
import type { EscenarioApi } from './handlers';
import { datasetsDemo } from './investigador';

const RESUMEN = datasetsDemo.items[0]!;
const LISTA = /(\/api)?\/investigacion\/datasets(?:\?.*)?$/;
const DETALLE = /(\/api)?\/investigacion\/datasets\/([^/?]+)$/;
const EXPORTAR = /(\/api)?\/investigacion\/datasets\/([^/?]+)\/exportar(?:\?.*)?$/;

const FILAS_BASE: CasoAnonimizado[] = [
  {
    sujeto: 'S-001',
    edad_rango: '45-54',
    mes_caso: '2026-05',
    mes_tsh: '2026-05',
    tsh: 2.4,
    tsh_unidad: 'µUI/mL',
    mes_t3: '2026-05',
    t3: 1.2,
    t3_unidad: 'ng/mL',
    mes_t4: '2026-05',
    t4: 8.1,
    t4_unidad: 'µg/dL',
    tamano_nodulo_mm: 14,
    lateralidad: 'derecho',
    tirads: 'TR4',
    bethesda: 'V',
    cie10: 'E04.1',
    tipo_diagnostico: 'benigno',
    tipo_consulta: 'primera',
  },
  {
    sujeto: 'S-002',
    edad_rango: '55-64',
    mes_caso: '2026-04',
    mes_tsh: '2026-04',
    tsh: 1.8,
    tsh_unidad: 'µUI/mL',
    mes_t3: null,
    t3: null,
    t3_unidad: null,
    mes_t4: null,
    t4: null,
    t4_unidad: null,
    tamano_nodulo_mm: 22,
    lateralidad: 'izquierdo',
    tirads: 'TR5',
    bethesda: 'VI',
    cie10: 'C73',
    tipo_diagnostico: 'maligno',
    tipo_consulta: 'primera',
  },
  {
    sujeto: 'S-003',
    edad_rango: '35-44',
    mes_caso: '2026-03',
    mes_tsh: '2026-03',
    tsh: 3.1,
    tsh_unidad: 'µUI/mL',
    mes_t3: null,
    t3: null,
    t3_unidad: null,
    mes_t4: null,
    t4: null,
    t4_unidad: null,
    tamano_nodulo_mm: 9,
    lateralidad: 'derecho',
    tirads: 'TR3',
    bethesda: 'III',
    cie10: 'E04.1',
    tipo_diagnostico: 'indeterminado',
    tipo_consulta: 'seguimiento',
  },
];

const FILAS: CasoAnonimizado[] = [
  ...FILAS_BASE,
  ...Array.from({ length: 9 }, (_, indice) => ({
    ...FILAS_BASE[indice % FILAS_BASE.length]!,
    sujeto: `S-${String(indice + 4).padStart(3, '0')}`,
    mes_caso: `2026-${String((indice % 12) + 1).padStart(2, '0')}`,
  })),
];

const DETALLE_DEMO: Dataset = { ...RESUMEN, items: FILAS };

function errorDe(escenario: EscenarioApi): Response | null {
  if (escenario === 'noAutenticado' || escenario === 'sesionExpirada') {
    return HttpResponse.json({ error: 'No autenticado' }, { status: 401 });
  }
  if (escenario === 'sinPermiso') {
    return HttpResponse.json({ error: 'Permiso insuficiente' }, { status: 403 });
  }
  if (escenario === 'error') {
    return HttpResponse.json({ error: 'Error interno' }, { status: 500 });
  }
  return null;
}

/** Lista, detalle y exportación de datasets con la forma del contrato real. */
export function crearHandlersDatasets(escenario: EscenarioApi, demorar: () => Promise<void>) {
  return [
    http.get(EXPORTAR, async ({ request }) => {
      const error = errorDe(escenario);
      if (error) return error;
      await demorar();
      if (!new URL(request.url).pathname.endsWith(`/${RESUMEN.id}/exportar`)) {
        return HttpResponse.json({ error: 'No encontrado' }, { status: 404 });
      }
      const formato = new URL(request.url).searchParams.get('formato') === 'json' ? 'json' : 'csv';
      const columnas = Object.keys(FILAS[0] ?? {});
      const escapar = (valor: unknown): string => {
        if (valor === null || valor === undefined) return '';
        const texto = String(valor);
        return /[",\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
      };
      const contenido =
        formato === 'csv'
          ? [
              columnas.join(','),
              ...FILAS.map((fila) =>
                columnas
                  .map((columna) => escapar((fila as Record<string, unknown>)[columna]))
                  .join(','),
              ),
            ].join('\n') + '\n'
          : JSON.stringify({ ...RESUMEN, items: FILAS });
      return new HttpResponse(contenido, {
        headers: {
          'Content-Type': formato === 'csv' ? 'text/csv' : 'application/json',
          'Content-Disposition': `attachment; filename="dataset-${RESUMEN.id}.${formato}"`,
        },
      });
    }),
    http.get(DETALLE, async ({ request }) => {
      const error = errorDe(escenario);
      if (error) return error;
      await demorar();
      const id = new URL(request.url).pathname.split('/').at(-1);
      if (escenario === 'vacio' || id !== RESUMEN.id) {
        return HttpResponse.json({ error: 'No encontrado' }, { status: 404 });
      }
      return HttpResponse.json(DETALLE_DEMO);
    }),
    http.get(LISTA, async () => {
      const error = errorDe(escenario);
      if (error) return error;
      await demorar();
      return HttpResponse.json(escenario === 'vacio' ? { total: 0, items: [] } : datasetsDemo);
    }),
  ];
}
