import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../api/resultados';
import type { CasoResumen } from '../api/pacientes';
import { imagenesDemo, inferenciasDemo } from './medicos';
import { inferenciaDeCaso } from './medicos-escenarios';

const baseImagen = imagenesDemo[0]!;
const artefactosCompletos = {
  mascara_url: '/demo/artefactos/mascara-1.svg',
  mgac_url: '/demo/artefactos/mgac-1.svg',
  xml_url: null,
  superposicion_url: '/demo/artefactos/superposicion-1.svg',
};

function imagenP023(id: string, casoId: string): ImagenCaso {
  return {
    ...baseImagen,
    id,
    url: '/demo/ecografia-1.svg',
    ancho: 1024,
    alto: 768,
    formato: 'svg',
    creado_en: '2026-11-18T14:24:00Z',
    caso_id: casoId,
    sha256: 'c'.repeat(64),
  };
}

function noduloComplejo(
  indice: number,
  clase: string,
  caja: { x: number; y: number; w: number; h: number },
): NoduloInferencia {
  return {
    indice,
    clase,
    confianza: 0.7,
    probabilidad_benigno: clase === 'benigno' ? 0.7 : 0.2,
    probabilidad_maligno: clase === 'maligno' ? 0.8 : 0.3,
    caja,
    region_analizada: {
      xmin: caja.x,
      ymin: caja.y,
      xmax: caja.x + caja.w,
      ymax: caja.y + caja.h,
    },
    pixeles_mascara: 12_840,
    artefactos: artefactosCompletos,
  };
}

const cajaComun = { x: 388, y: 306, w: 232, h: 176 };
const imagenCompleja = imagenP023('img-complejo', 'caso-pendiente-complejo');
const imagenHistorial = imagenP023('img-historial', 'caso-historial-minuto');

export const casosP023: CasoResumen[] = [
  {
    id: 'caso-pendiente-complejo',
    codigo: 'CASO-PENDIENTE-COMPLEJO',
    paciente_id: 'pac-001',
    paciente_codigo: 'PAC-0001',
    creado_en: '2026-11-17T20:00:00Z',
  },
  {
    id: 'caso-historial-minuto',
    codigo: 'CASO-HISTORIAL-MINUTO',
    paciente_id: 'pac-001',
    paciente_codigo: 'PAC-0001',
    creado_en: '2026-11-17T21:00:00Z',
  },
];

const inferenciasComplejas: Inferencia[] = [
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-complejo-1', 'img-complejo', {
    creado_en: '2026-11-20T10:00:15Z',
    resultado: 'maligno',
    confianza: 0.8,
    nodulos: [
      noduloComplejo(1, 'benigno', cajaComun),
      noduloComplejo(2, 'maligno', { x: 120, y: 96, w: 168, h: 140 }),
      noduloComplejo(3, 'indeterminado', { x: 640, y: 420, w: 150, h: 120 }),
    ],
  }),
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-complejo-2', 'img-complejo', {
    creado_en: '2026-11-20T10:00:42Z',
    confianza: 0.7,
    nodulos: [noduloComplejo(1, 'benigno', cajaComun)],
  }),
];

const inferenciasHistorial: Inferencia[] = [
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-h-a', 'img-historial', {
    creado_en: '2026-11-20T10:00:15Z',
    confianza: 0.7,
    nodulos: [noduloComplejo(1, 'benigno', cajaComun)],
  }),
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-h-b', 'img-historial', {
    creado_en: '2026-11-20T10:00:42Z',
    confianza: 0.7,
    nodulos: [noduloComplejo(1, 'benigno', cajaComun)],
  }),
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-h-c', 'img-historial', {
    creado_en: '2026-11-20T05:00:15-05:00',
    confianza: 0.7,
    nodulos: [noduloComplejo(1, 'benigno', cajaComun)],
  }),
];

export const fixturesP023: Record<string, { imagenes: ImagenCaso[]; inferencias: Inferencia[] }> = {
  'caso-pendiente-complejo': { imagenes: [imagenCompleja], inferencias: inferenciasComplejas },
  'caso-historial-minuto': { imagenes: [imagenHistorial], inferencias: inferenciasHistorial },
};
