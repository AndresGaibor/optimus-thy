import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia } from '../api/resultados';
import type { CasoResumen } from '../api/pacientes';
import { imagenesDemo, inferenciasDemo } from './medicos';
import { imagenDeCaso, inferenciaDeCaso } from './medicos-escenarios';
import { casosP023, fixturesP023 } from './medicos-p023';

const baseImagen = imagenesDemo[0]!;

function imagenSintetica(
  id: string,
  url: string,
  ancho: number,
  alto: number,
  casoId: string,
  creadoEn = '2026-11-18T14:24:00Z',
): ImagenCaso {
  return {
    ...baseImagen,
    id,
    url,
    ancho,
    alto,
    formato: 'svg',
    creado_en: creadoEn,
    caso_id: casoId,
    sha256: 'c'.repeat(64),
  };
}

const artefactosCompletos = {
  mascara_url: '/demo/artefactos/mascara-1.svg',
  mgac_url: '/demo/artefactos/mgac-1.svg',
  xml_url: null,
  superposicion_url: '/demo/artefactos/superposicion-1.svg',
};

function nodulo(
  indice: number,
  clase: string | null,
  confianza: number | null,
  probabilidadBenigno: number | null,
  probabilidadMaligno: number | null,
  caja: { x: number | null; y: number | null; w: number | null; h: number | null },
  artefactos: Inferencia['nodulos'][number]['artefactos'] = {
    mascara_url: null,
    mgac_url: null,
    xml_url: null,
    superposicion_url: null,
  },
): Inferencia['nodulos'][number] {
  return {
    indice,
    clase,
    confianza,
    probabilidad_benigno: probabilidadBenigno,
    probabilidad_maligno: probabilidadMaligno,
    caja,
    region_analizada:
      caja.x !== null && caja.y !== null && caja.w !== null && caja.h !== null
        ? { xmin: caja.x, ymin: caja.y, xmax: caja.x + caja.w, ymax: caja.y + caja.h }
        : null,
    pixeles_mascara: 12_840,
    artefactos,
  };
}

function caso(id: string, codigo: string, creadoEn: string): CasoResumen {
  return {
    id,
    codigo,
    paciente_id: 'pac-001',
    paciente_codigo: 'PAC-0001',
    creado_en: creadoEn,
  };
}

export const casosP022: CasoResumen[] = [
  caso('caso-artefactos', 'CASO-ARTEFACTOS', '2026-11-17T11:00:00Z'),
  caso('caso-notas-largas', 'CASO-NOTAS-LARGAS', '2026-11-17T12:00:00Z'),
  caso('caso-desconocido', 'CASO-DESCONOCIDO', '2026-11-17T13:00:00Z'),
  caso('caso-puntajes', 'CASO-PUNTAJES', '2026-11-17T14:00:00Z'),
  caso('caso-parcial', 'CASO-PARCIAL', '2026-11-17T15:00:00Z'),
  caso('caso-divergencia', 'CASO-DIVERGENCIA', '2026-11-17T16:00:00Z'),
  caso('caso-sin-original', 'CASO-SIN-ORIGINAL', '2026-11-17T17:00:00Z'),
  caso('caso-imagenes', 'CASO-IMAGENES', '2026-11-17T18:00:00Z'),
  caso('caso-fuera-marco', 'CASO-FUERA-MARCO', '2026-11-17T19:00:00Z'),
  ...casosP023,
];

export const NOTA_CONCLUSION_LARGA =
  'Se revisa la ecografía junto con la historia clínica sintética. El nódulo presenta bordes regulares y ecogenicidad homogénea; se recomienda correlacionar con control ecográfico programado. Observaciones extensas únicamente para comprobar que el panel y el diálogo mantienen la lectura sin desbordar, sin truncar el texto y sin ocultar la decisión registrada ni la fecha de registro.';

const imagenesArtefactos: ImagenCaso[] = [
  imagenSintetica('img-art-1', '/demo/ecografia-1.svg', 1024, 768, 'caso-artefactos'),
  imagenSintetica(
    'img-art-2',
    '/demo/ecografia-3.svg',
    900,
    1200,
    'caso-artefactos',
    '2026-11-18T14:29:00Z',
  ),
];

const inferenciasArtefactos: Inferencia[] = [
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-art-1', 'img-art-1', {
    creado_en: '2026-11-20T10:00:00Z',
    resultado: 'maligno',
    confianza: 0.78,
    nodulos: [
      nodulo(1, 'benigno', 0.71, 0.7, 0.3, { x: 388, y: 306, w: 232, h: 176 }, artefactosCompletos),
      nodulo(
        2,
        'maligno',
        0.66,
        0.22,
        0.78,
        { x: 120, y: 96, w: 168, h: 140 },
        {
          mascara_url: null,
          mgac_url: null,
          xml_url: null,
          superposicion_url: '/demo/artefactos/superposicion-1.svg',
        },
      ),
      nodulo(3, 'indeterminado', 0.4, null, null, { x: 640, y: 420, w: 150, h: 120 }),
    ],
  }),
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-art-2', 'img-art-1', {
    creado_en: '2026-11-20T10:00:00Z',
    confianza: 0.9,
    nodulos: [nodulo(1, 'benigno', 0.9, 0.9, 0.1, { x: 388, y: 306, w: 232, h: 176 })],
  }),
  inferenciaDeCaso(inferenciasDemo[1]!, 'inf-art-3', 'img-art-2', {
    creado_en: '2026-11-19T09:00:00Z',
    nodulos: [
      nodulo(
        1,
        'maligno',
        0.81,
        0.19,
        0.81,
        { x: 484, y: 480, w: 196, h: 260 },
        artefactosCompletos,
      ),
    ],
  }),
];

const imagenNota = imagenDeCaso(imagenesDemo[0]!, 'img-nota', 'caso-notas-largas');
const inferenciaNota = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-nota', 'img-nota', {
  creado_en: '2026-11-18T15:00:00Z',
  confianza: 0.8,
  nodulos: [nodulo(1, 'benigno', 0.8, 0.8, 0.2, { x: 388, y: 306, w: 232, h: 176 })],
});
const imagenDesc = imagenDeCaso(imagenesDemo[0]!, 'img-desc', 'caso-desconocido');
const inferenciaDesc = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-desc', 'img-desc', {
  resultado: 'indeterminado',
  confianza: 0.5,
  nodulos: [],
});
const imagenPunt = imagenDeCaso(imagenesDemo[0]!, 'img-punt', 'caso-puntajes');
const inferenciaPunt = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-punt', 'img-punt', {
  confianza: 0,
  nodulos: [nodulo(1, 'benigno', 1, 0, 1, { x: 388, y: 306, w: 232, h: 176 })],
});
const imagenParcial = imagenDeCaso(imagenesDemo[0]!, 'img-parcial', 'caso-parcial');
const inferenciaParcial = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-parcial', 'img-parcial', {
  resultado: 'benigno',
  confianza: null,
  ancho: null,
  alto: null,
  version_contrato: null,
  huella_modelos: null,
  umbrales: null,
  nodulos: [nodulo(1, null, null, null, 1.2, { x: null, y: null, w: null, h: null })],
});
const imagenDiv = imagenDeCaso(imagenesDemo[0]!, 'img-div', 'caso-divergencia');
const inferenciaDiv = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-div', 'img-div', {
  resultado: 'maligno',
  confianza: 0.83,
  nodulos: [nodulo(1, 'benigno', 0.71, 0.7, 0.3, { x: 388, y: 306, w: 232, h: 176 })],
});
const imagenSinOriginal: ImagenCaso = imagenSintetica(
  'img-sin-original',
  '',
  1024,
  768,
  'caso-sin-original',
);
const inferenciaSinOriginal = inferenciaDeCaso(
  inferenciasDemo[0]!,
  'inf-sin-original',
  'img-sin-original',
  {
    confianza: 0.94,
    nodulos: [nodulo(1, 'benigno', 0.94, 0.94, 0.06, { x: 388, y: 306, w: 232, h: 176 })],
  },
);

const imagenFuera = imagenDeCaso(imagenesDemo[0]!, 'img-fuera', 'caso-fuera-marco');
const inferenciaFuera = inferenciaDeCaso(inferenciasDemo[0]!, 'inf-fuera', 'img-fuera', {
  ancho: 1024,
  alto: 768,
  confianza: 0.9,
  nodulos: [nodulo(1, 'benigno', 0.9, 0.9, 0.1, { x: 1000, y: 740, w: 80, h: 80 })],
});

export const imagenesCasosDemo: ImagenCaso[] = [
  imagenSintetica('img-cuadrada', '/demo/ecografia-cuadrada.svg', 600, 600, 'caso-imagenes'),
  imagenSintetica('img-pequena', '/demo/ecografia-pequena.svg', 320, 240, 'caso-imagenes'),
  imagenSintetica('img-marcas', '/demo/ecografia-marcas.svg', 1024, 768, 'caso-imagenes'),
  imagenSintetica('img-retrato', '/demo/ecografia-3.svg', 900, 1200, 'caso-imagenes'),
];

const inferenciasImagenes: Inferencia[] = imagenesCasosDemo.map((imagen, indice) =>
  inferenciaDeCaso(inferenciasDemo[0]!, `inf-img-${indice + 1}`, imagen.id, {
    ancho: imagen.ancho,
    alto: imagen.alto,
    confianza: 0.9,
    nodulos: [
      nodulo(1, 'benigno', 0.9, 0.9, 0.1, {
        x: Math.round(imagen.ancho * 0.25),
        y: Math.round(imagen.alto * 0.25),
        w: Math.round(imagen.ancho * 0.3),
        h: Math.round(imagen.alto * 0.25),
      }),
    ],
  }),
);

interface FixtureCaso {
  imagenes: ImagenCaso[];
  inferencias: Inferencia[];
}

const FIXTURES_P022: Record<string, FixtureCaso> = {
  'caso-artefactos': { imagenes: imagenesArtefactos, inferencias: inferenciasArtefactos },
  'caso-notas-largas': { imagenes: [imagenNota], inferencias: [inferenciaNota] },
  'caso-desconocido': { imagenes: [imagenDesc], inferencias: [inferenciaDesc] },
  'caso-puntajes': { imagenes: [imagenPunt], inferencias: [inferenciaPunt] },
  'caso-parcial': { imagenes: [imagenParcial], inferencias: [inferenciaParcial] },
  'caso-divergencia': { imagenes: [imagenDiv], inferencias: [inferenciaDiv] },
  'caso-sin-original': { imagenes: [imagenSinOriginal], inferencias: [inferenciaSinOriginal] },
  'caso-imagenes': { imagenes: imagenesCasosDemo, inferencias: inferenciasImagenes },
  'caso-fuera-marco': { imagenes: [imagenFuera], inferencias: [inferenciaFuera] },
  ...fixturesP023,
};

export function imagenesDelCasoP022(casoId: string): ImagenCaso[] | null {
  return FIXTURES_P022[casoId]?.imagenes ?? null;
}

export function inferenciasDelCasoP022(casoId: string): Inferencia[] | null {
  return FIXTURES_P022[casoId]?.inferencias ?? null;
}

export function decisionDemoPara(inferenciaId: string) {
  if (inferenciaId === 'inf-1') {
    return {
      decision: 'acepta',
      resultado: 'benigno',
      resultado_corregido: null,
      observaciones: 'Conclusión sintética para la demo; no es un caso clínico real.',
      creado_en: '2026-11-19T10:30:00Z',
      autor: { id: 'usr-demo', rol: 'doctor' },
    };
  }
  if (inferenciaId === 'inf-nota') {
    return {
      decision: 'corrige',
      resultado: 'benigno',
      resultado_corregido: 'maligno',
      observaciones: NOTA_CONCLUSION_LARGA,
      creado_en: '2026-11-19T11:00:00Z',
      autor: { id: 'usr-demo', rol: 'doctor' },
    };
  }
  if (inferenciaId === 'inf-art-1') {
    return {
      decision: 'descarta',
      resultado: 'benigno',
      resultado_corregido: null,
      observaciones: 'Conclusión sintética de divergencia para revisión de interfaz.',
      creado_en: '2026-11-20T11:00:00Z',
      autor: { id: 'usr-demo', rol: 'doctor' },
    };
  }
  return null;
}
