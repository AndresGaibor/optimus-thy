import { http, HttpResponse } from 'msw';
import { errorApi, type EscenarioApi } from './handlers';

const RUTAS = {
  historial: /\/(?:api\/)?casos\/[^/]+\/ficha\/historial(?:\?.*)?$/,
  cerrar: /\/(?:api\/)?casos\/[^/]+\/ficha\/cerrar(?:\?.*)?$/,
  reabrir: /\/(?:api\/)?casos\/[^/]+\/ficha\/reabrir(?:\?.*)?$/,
  ficha: /\/(?:api\/)?casos\/[^/]+\/ficha(?:\?.*)?$/,
};

const FICHA_DEMO = {
  caso_id: 'caso-demo',
  tsh: '2.300',
  tsh_unidad: 'µUI/mL',
  tsh_fecha: null,
  t3: null,
  t3_unidad: null,
  t3_fecha: null,
  t4: null,
  t4_unidad: null,
  t4_fecha: null,
  tamano_nodulo_mm: '12.5',
  lateralidad: 'derecho',
  edad_anios: 46,
  sexo: 'femenino',
  antecedente_familiar_cancer_tiroideo: true,
  composicion_nodulo: 'mixto',
  ecogenicidad: 'hipoecoico',
  forma_nodulo: 'mas_ancha_que_alta',
  margenes_nodulo: 'mal_definidos',
  focos_ecogenicos: ['macrocalcificaciones'],
  tirads_puntaje: 5,
  tirads: 'TR4',
  bethesda: 'II',
  resultado_histopatologico: 'benigno',
  estado_malignidad: 'benigno',
  cie10: null,
  tipo_diagnostico: null,
  tipo_consulta: null,
};

interface VersionFichaDemo {
  version: number;
  creado_en: string;
  autor_id: string | null;
  autor_nombre: string | null;
  campos_cambiados: string[];
  antes: Record<string, string | null> | null;
  despues: Record<string, string | null>;
}

function textoPlano(ficha: Record<string, unknown>): Record<string, string | null> {
  return Object.fromEntries(
    Object.entries(ficha).map(([campo, valor]) => [
      campo,
      valor === null ? null : Array.isArray(valor) ? valor.join(', ') : String(valor),
    ]),
  );
}

/** Handlers MSW de la ficha: estado, versiones, cierre y guardado parcial. */
export function crearHandlersFicha(escenario: EscenarioApi = 'ok') {
  let estado = {
    caso_id: 'caso-demo',
    registrada: true,
    version_actual: 1,
    cerrada_en: null as string | null,
    cerrada_por_id: null as string | null,
    cerrada_por_nombre: null as string | null,
    ficha: { ...FICHA_DEMO },
  };
  let versiones: VersionFichaDemo[] = [
    {
      version: 1,
      creado_en: '2026-12-01T09:00:00Z',
      autor_id: 'u-demo',
      autor_nombre: 'Equipo médico',
      campos_cambiados: ['sexo', 'tirads'],
      antes: { sexo: null, tirads: null },
      despues: { sexo: 'femenino', tirads: 'TR4' },
    },
  ];
  let siguienteVersion = 2;

  return [
    http.get(RUTAS.historial, () =>
      HttpResponse.json({ total: versiones.length, items: versiones }),
    ),
    http.post(RUTAS.cerrar, () => {
      estado = {
        ...estado,
        version_actual: estado.version_actual + 1,
        cerrada_en: '2026-12-09T10:00:00Z',
        cerrada_por_id: 'u-demo',
        cerrada_por_nombre: 'Equipo médico',
      };
      return HttpResponse.json(estado);
    }),
    http.post(RUTAS.reabrir, () => {
      estado = {
        ...estado,
        version_actual: estado.version_actual + 1,
        cerrada_en: null,
        cerrada_por_id: null,
        cerrada_por_nombre: null,
      };
      return HttpResponse.json(estado);
    }),
    http.get(RUTAS.ficha, () => HttpResponse.json(estado)),
    http.patch(RUTAS.ficha, async ({ request }) => {
      if (escenario === 'validacion') {
        return HttpResponse.json(
          errorApi(
            'validation_error',
            'estado de malignidad: se requiere Bethesda V o VI o histopatología maligna para maligno.',
          ),
          { status: 422 },
        );
      }
      const cambios = (await request.json()) as Record<string, unknown>;
      const versionEsperada = cambios.version_esperada;
      delete cambios.version_esperada;
      if (typeof versionEsperada === 'number' && versionEsperada !== estado.version_actual) {
        return HttpResponse.json(
          errorApi('version_conflict', 'La ficha cambió en otra sesión. Recarga antes de guardar.'),
          { status: 409 },
        );
      }
      const antes = textoPlano(estado.ficha);
      estado = {
        ...estado,
        version_actual: estado.version_actual + 1,
        ficha: { ...estado.ficha, ...cambios },
      };
      versiones = [
        {
          version: siguienteVersion,
          creado_en: '2026-12-09T10:00:00Z',
          autor_id: 'u-demo',
          autor_nombre: 'Equipo médico',
          campos_cambiados: Object.keys(cambios),
          antes,
          despues: textoPlano(estado.ficha),
        },
        ...versiones,
      ];
      siguienteVersion += 1;
      return HttpResponse.json(estado);
    }),
  ];
}
