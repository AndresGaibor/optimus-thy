import type { CasoDetalle } from '../api/casos';
import type { Consentimiento } from '../api/consentimientos';
import type { EstadoFicha, VersionFicha } from '../api/fichas';
import type { ImagenCaso } from '../api/imagenes';
import type { Inferencia, ResultadoGuardado } from '../api/resultados';
import type { HitoCronologia } from '../api/cronologia';

export const casoDemo: CasoDetalle = {
  id: 'demo',
  codigo: 'CASO-0001',
  paciente_id: 'pac-001',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-11-18T14:20:00Z',
  tiene_ficha: true,
  documentos: 2,
  imagenes: 3,
  consentimientos: 1,
};

const imagenBase = {
  caso_id: 'demo',
  sha256: 'a'.repeat(64),
  ancho: 1024,
  alto: 768,
  tamano_bytes: 248_320,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-11-18T14:24:00Z',
  url_expira_en: 4_102_444_800,
};

export const imagenesDemo: ImagenCaso[] = [
  { ...imagenBase, id: 'img-1', formato: 'svg', url: '/demo/ecografia-1.svg' },
  {
    ...imagenBase,
    id: 'img-2',
    formato: 'svg',
    url: '/demo/ecografia-2.svg',
    creado_en: '2026-11-18T14:26:00Z',
    tamano_bytes: 231_424,
  },
  {
    ...imagenBase,
    id: 'img-3',
    formato: 'svg',
    url: '/demo/ecografia-3.svg',
    ancho: 900,
    alto: 1200,
    creado_en: '2026-11-18T14:29:00Z',
    tamano_bytes: 318_976,
  },
];

export const inferenciasDemo: Inferencia[] = [
  {
    id: 'inf-1',
    imagen_id: 'img-1',
    modelo: { id: 'modelo-1', nombre: 'Tiroides-Swin', version: '1.4.0' },
    resultado: 'benigno',
    confianza: 0.94,
    revisada: true,
    tiempo_ms: 812,
    ancho: 1024,
    alto: 768,
    version_contrato: '2026-11-01',
    huella_modelos: 'b'.repeat(64),
    umbrales: { benigno: 0.5, maligno: 0.5 },
    creado_en: '2026-11-18T14:31:00Z',
    nodulos: [
      {
        indice: 1,
        clase: 'benigno',
        confianza: 0.94,
        probabilidad_benigno: 0.94,
        probabilidad_maligno: 0.06,
        caja: { x: null, y: null, w: null, h: null },
        region_analizada: null,
        pixeles_mascara: 18_420,
        artefactos: {
          mascara_url: null,
          mgac_url: null,
          xml_url: null,
          superposicion_url: null,
        },
      },
    ],
  },
  {
    id: 'inf-2',
    imagen_id: 'img-2',
    modelo: { id: 'modelo-1', nombre: 'Tiroides-Swin', version: '1.4.0' },
    resultado: 'maligno',
    confianza: 0.81,
    revisada: false,
    tiempo_ms: 764,
    ancho: 1024,
    alto: 768,
    version_contrato: '2026-11-01',
    huella_modelos: 'b'.repeat(64),
    umbrales: { benigno: 0.5, maligno: 0.5 },
    creado_en: '2026-11-19T09:12:00Z',
    nodulos: [
      {
        indice: 1,
        clase: 'maligno',
        confianza: 0.81,
        probabilidad_benigno: 0.19,
        probabilidad_maligno: 0.81,
        caja: { x: 484, y: 280, w: 196, h: 168 },
        region_analizada: { x: 484, y: 280, w: 196, h: 168 },
        pixeles_mascara: 12_840,
        artefactos: {
          mascara_url: null,
          mgac_url: null,
          xml_url: null,
          superposicion_url: null,
        },
      },
    ],
  },
];

export const resultadosDemo: ResultadoGuardado[] = inferenciasDemo.map((inferencia, indice) => ({
  ...inferencia,
  caso_id: 'demo',
  caso_codigo: 'CASO-0001',
  paciente_codigo: indice === 0 ? 'PAC-0001' : 'PAC-0002',
}));

export const consentimientosDemo: Consentimiento[] = [
  {
    id: 'cons-1',
    caso_id: 'demo',
    base_legal: 'atencion_de_salud',
    version_texto: '2026-10-01',
    otorgado_en: '2026-11-18T14:22:00Z',
    revocado_en: null,
    vigente: true,
  },
];

export const fichaDemo: EstadoFicha = {
  caso_id: 'demo',
  registrada: true,
  version_actual: 2,
  cerrada_en: null,
  cerrada_por_id: null,
  cerrada_por_nombre: null,
  ficha: {
    caso_id: 'demo',
    tsh: '2.4',
    tsh_unidad: 'mUI/L',
    tsh_fecha: '2026-11-10',
    t3: '1.2',
    t3_unidad: 'ng/mL',
    t3_fecha: '2026-11-10',
    t4: '8.1',
    t4_unidad: 'µg/dL',
    t4_fecha: '2026-11-10',
    tamano_nodulo_mm: '18.0',
    lateralidad: 'derecho',
    edad_anios: 46,
    sexo: 'femenino',
    antecedente_familiar_cancer_tiroideo: false,
    composicion_nodulo: 'solido',
    ecogenicidad: 'hipoecoico',
    forma_nodulo: 'mas_ancha_que_alta',
    margenes_nodulo: 'mal_definidos',
    focos_ecogenicos: ['puntiformes'],
    tirads_puntaje: 7,
    tirads: 'TR5',
    bethesda: 'V',
    resultado_histopatologico: 'maligno',
    estado_malignidad: 'maligno',
    cie10: 'C73',
    tipo_diagnostico: 'confirmado',
    tipo_consulta: 'primera',
  },
};

export const historialFichaDemo: VersionFicha[] = [
  {
    version: 2,
    creado_en: '2026-11-19T09:20:00Z',
    autor_id: 'usr-demo',
    autor_nombre: 'Médica Demo',
    campos_cambiados: ['bethesda', 'resultado_histopatologico'],
    antes: { bethesda: 'IV' },
    despues: { bethesda: 'V', resultado_histopatologico: 'maligno' },
  },
  {
    version: 1,
    creado_en: '2026-11-18T14:35:00Z',
    autor_id: 'usr-demo',
    autor_nombre: 'Médica Demo',
    campos_cambiados: ['tsh', 'tamano_nodulo_mm', 'tirads_puntaje'],
    antes: null,
    despues: { tsh: '2.4', tamano_nodulo_mm: '18.0', tirads_puntaje: '7' },
  },
];

export const cronologiaDemo: HitoCronologia[] = [
  {
    id: 'inferencia:inf-2',
    tipo: 'inferencia',
    ocurrido_en: '2026-11-19T09:12:00Z',
    titulo: 'Inferencia completada',
    detalle: 'Tiroides-Swin 1.4.0 · maligno (0.81)',
    actor: 'Sistema',
    recurso: { tipo: 'inferencia', id: 'inf-2' },
  },
  {
    id: 'cambio_ficha:demo-v2',
    tipo: 'cambio_ficha',
    ocurrido_en: '2026-11-19T09:20:00Z',
    titulo: 'Ficha clínica actualizada',
    detalle: 'Bethesda y resultado histopatológico',
    actor: 'Médica Demo',
  },
  {
    id: 'imagen:img-3',
    tipo: 'imagen',
    ocurrido_en: '2026-11-18T14:29:00Z',
    titulo: 'Ecografía cargada',
    detalle: 'ECO-03 · 900 × 1200',
    actor: 'Médica Demo',
    recurso: { tipo: 'imagen', id: 'img-3' },
  },
  {
    id: 'consentimiento:cons-1',
    tipo: 'consentimiento',
    ocurrido_en: '2026-11-18T14:22:00Z',
    titulo: 'Consentimiento de atención clínica',
    detalle: 'Versión 2026-10-01',
    actor: 'Médica Demo',
    recurso: { tipo: 'consentimiento', id: 'cons-1' },
  },
  {
    id: 'imagen:img-1',
    tipo: 'imagen',
    ocurrido_en: '2026-11-18T14:24:00Z',
    titulo: 'Ecografía cargada',
    detalle: 'ECO-01 · 1024 × 768',
    actor: 'Médica Demo',
    recurso: { tipo: 'imagen', id: 'img-1' },
  },
];
