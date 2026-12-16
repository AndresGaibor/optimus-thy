import type { FormularioFicha } from './fichaFormulario';

export type SeccionFicha = 'antecedentes' | 'laboratorio' | 'caracteristicas' | 'diagnostico';

export const SECCIONES: ReadonlyArray<{ clave: SeccionFicha; id: string; titulo: string }> = [
  { clave: 'antecedentes', id: 'ficha-antecedentes', titulo: 'Antecedentes' },
  { clave: 'laboratorio', id: 'ficha-laboratorio', titulo: 'Laboratorio' },
  {
    clave: 'caracteristicas',
    id: 'ficha-caracteristicas',
    titulo: 'Características ecográficas',
  },
  { clave: 'diagnostico', id: 'ficha-diagnostico', titulo: 'Citología y diagnóstico' },
];

const CAMPOS_POR_SECCION: Record<SeccionFicha, ReadonlyArray<keyof FormularioFicha>> = {
  antecedentes: ['sexo', 'antecedente_familiar'],
  laboratorio: [
    'tsh',
    'tsh_unidad',
    'tsh_fecha',
    't3',
    't3_unidad',
    't3_fecha',
    't4',
    't4_unidad',
    't4_fecha',
  ],
  caracteristicas: [
    'tamano_nodulo_mm',
    'lateralidad',
    'composicion_nodulo',
    'ecogenicidad',
    'forma_nodulo',
    'margenes_nodulo',
    'focos_ecogenicos',
    'tirads',
  ],
  diagnostico: [
    'bethesda',
    'resultado_histopatologico',
    'estado_malignidad',
    'cie10',
    'tipo_diagnostico',
    'tipo_consulta',
  ],
};

export function seccionDeCampo(campo: keyof FormularioFicha): SeccionFicha {
  for (const seccion of SECCIONES) {
    if (CAMPOS_POR_SECCION[seccion.clave].includes(campo)) return seccion.clave;
  }
  return 'diagnostico';
}

export function campoDeErrorServidor(mensaje: string): keyof FormularioFicha | null {
  const normalizado = mensaje.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const campo = normalizado.split(':')[0]?.trim() ?? normalizado;
  const mapa: ReadonlyArray<[string, keyof FormularioFicha]> = [
    ['composicion', 'composicion_nodulo'],
    ['ecogenicidad', 'ecogenicidad'],
    ['forma del nodulo', 'forma_nodulo'],
    ['margenes', 'margenes_nodulo'],
    ['focos', 'focos_ecogenicos'],
    ['estado de malignidad', 'estado_malignidad'],
    ['bethesda', 'bethesda'],
    ['histopatologico', 'resultado_histopatologico'],
    ['cie-10', 'cie10'],
    ['cie10', 'cie10'],
    ['ti-rads', 'tirads'],
    ['tamano', 'tamano_nodulo_mm'],
    ['tsh', 'tsh'],
  ];
  const porPrefijo = mapa.find(([token]) => campo.includes(token));
  if (porPrefijo) return porPrefijo[1];
  return mapa.find(([token]) => normalizado.includes(token))?.[1] ?? null;
}

export function enfocarCampo(campo: keyof FormularioFicha): void {
  const destino =
    document.querySelector<HTMLElement>(`[data-campo="${campo}"]`) ??
    document.getElementById(`ficha-${campo}`);
  if (destino && document.activeElement !== destino) destino.focus();
}
