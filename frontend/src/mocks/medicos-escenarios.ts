import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia } from '../api/resultados';
import type { PacienteDetalle } from '../api/pacientes';
import { inferenciasDemo } from './medicos';

/** Paciente sintético con varios casos para la demo del espacio clínico. */
export const pacienteDetalleDemo: PacienteDetalle = {
  id: 'pac-001',
  codigo: 'PAC-0001',
  creado_en: '2026-03-10T10:15:00Z',
  total_casos: 7,
  casos: [
    {
      id: 'caso-sin-eco',
      codigo: 'CASO-SIN-ECO',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-02T09:00:00Z',
    },
    {
      id: 'caso-sin-analisis',
      codigo: 'CASO-SIN-ANALISIS',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-10T09:00:00Z',
    },
    {
      id: 'caso-multiples',
      codigo: 'CASO-MULTIPLES',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-14T09:00:00Z',
    },
    {
      id: 'caso-sin-nodulo',
      codigo: 'CASO-SIN-NODULO',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-15T09:00:00Z',
    },
    {
      id: 'caso-tres-nodulos',
      codigo: 'CASO-TRES-NODULOS',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-16T09:00:00Z',
    },
    {
      id: 'caso-geometria',
      codigo: 'CASO-GEOMETRIA',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-17T09:00:00Z',
    },
    {
      id: 'demo',
      codigo: 'CASO-0001',
      paciente_id: 'pac-001',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-11-18T14:20:00Z',
    },
  ],
};

/** Imagen copiada a otro caso sintético, sin cambiar la evidencia original. */
export function imagenDeCaso(base: ImagenCaso, id: string, casoId: string): ImagenCaso {
  return { ...base, id, caso_id: casoId };
}

/** Inferencia de una imagen concreta para escenarios de historial y nódulos. */
export function inferenciaDeCaso(
  base: Inferencia,
  id: string,
  imagenId: string,
  cambios: Partial<Inferencia> = {},
): Inferencia {
  return { ...base, id, imagen_id: imagenId, ...cambios };
}

export const inferenciasMultiplesDemo: Inferencia[] = [
  inferenciaDeCaso(inferenciasDemo[1]!, 'inf-multi-1', 'img-1', {
    creado_en: '2026-11-20T10:00:00Z',
  }),
  inferenciaDeCaso(inferenciasDemo[0]!, 'inf-multi-2', 'img-1', {
    creado_en: '2026-11-19T10:00:00Z',
    nodulos: [
      {
        ...inferenciasDemo[0]!.nodulos[0]!,
        caja: { x: 240, y: 180, w: 180, h: 140 },
        region_analizada: { xmin: 240, ymin: 180, xmax: 420, ymax: 320 },
      },
    ],
  }),
];

export const inferenciaSinNoduloDemo: Inferencia = inferenciaDeCaso(
  inferenciasDemo[0]!,
  'inf-sin-nodulo',
  'img-sin-nodulo',
  {
    resultado: 'sin_nodulo',
    confianza: null,
    nodulos: [],
  },
);

export const inferenciaTresNodulosDemo: Inferencia = inferenciaDeCaso(
  inferenciasDemo[1]!,
  'inf-tres',
  'img-tres',
  {
    nodulos: [
      {
        ...inferenciasDemo[1]!.nodulos[0]!,
        artefactos: {
          mascara_url: '/demo/artefactos/mascara-1.svg',
          mgac_url: '/demo/artefactos/mgac-1.svg',
          xml_url: null,
          superposicion_url: '/demo/artefactos/superposicion-1.svg',
        },
      },
      {
        ...inferenciasDemo[0]!.nodulos[0]!,
        indice: 2,
        caja: { x: 120, y: 96, w: 168, h: 140 },
        clase: 'benigno',
      },
      {
        ...inferenciasDemo[1]!.nodulos[0]!,
        indice: 3,
        caja: { x: 700, y: 420, w: 150, h: 120 },
      },
    ],
  },
);

export const inferenciaGeometriaDemo: Inferencia = inferenciaDeCaso(
  inferenciasDemo[1]!,
  'inf-geometria',
  'img-geometria',
  {
    ancho: null,
    alto: null,
    nodulos: [
      {
        ...inferenciasDemo[1]!.nodulos[0]!,
        indice: 1,
        caja: { x: null, y: null, w: null, h: null },
      },
    ],
  },
);
