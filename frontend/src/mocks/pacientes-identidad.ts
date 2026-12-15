import type {
  BusquedaIdentidad,
  CoincidenciaIdentidad,
  IdentidadPaciente,
  TipoBusquedaIdentidad,
} from '../api/pacientes';

/** Identidades sintéticas para catálogo y demo local; no corresponden a personas reales. */
export interface IdentidadSintetica extends IdentidadPaciente {
  id: string;
  codigo: string;
  total_casos: number;
  archivado_en: string | null;
}

export const identidadesSinteticas: IdentidadSintetica[] = [
  {
    id: 'pac-001',
    codigo: 'PAC-0001',
    nombres: 'Andrés',
    apellidos: 'Prueba',
    documento: '0601234567',
    fecha_nacimiento: '1985-03-14',
    total_casos: 3,
    archivado_en: null,
  },
  {
    id: 'pac-hom-1',
    codigo: 'PAC-0101',
    nombres: 'Andrés',
    apellidos: 'Prueba',
    documento: 'AB-12345',
    fecha_nacimiento: '1979-11-02',
    total_casos: 2,
    archivado_en: null,
  },
  {
    id: 'pac-hom-2',
    codigo: 'PAC-0102',
    nombres: 'Andres Prueba',
    apellidos: 'Sintético',
    documento: 'AB-67890',
    fecha_nacimiento: '1991-06-21',
    total_casos: 0,
    archivado_en: null,
  },
  {
    id: 'pac-unica-1',
    codigo: 'PAC-0301',
    nombres: 'Lucía',
    apellidos: 'Única',
    documento: 'XY-99887',
    fecha_nacimiento: '1988-07-19',
    total_casos: 1,
    archivado_en: null,
  },
  {
    id: 'pac-arch-1',
    codigo: 'PAC-0201',
    nombres: 'Andrés',
    apellidos: 'Archivado',
    documento: 'CD-76543',
    fecha_nacimiento: '1970-01-30',
    total_casos: 1,
    archivado_en: '2026-10-01T10:00:00Z',
  },
  {
    id: 'pac-particulas-1',
    codigo: 'PAC-0401',
    nombres: 'Ana de la',
    apellidos: 'Cruz',
    documento: 'ZZ-44556',
    fecha_nacimiento: '1982-04-12',
    total_casos: 1,
    archivado_en: null,
  },
  {
    id: 'pac-corto-1',
    codigo: 'PAC-0402',
    nombres: 'Li',
    apellidos: 'Wei',
    documento: 'YY-33445',
    fecha_nacimiento: '1990-08-05',
    total_casos: 1,
    archivado_en: null,
  },
  {
    id: 'pac-sin-identidad',
    codigo: 'PAC-SINID',
    nombres: '',
    apellidos: '',
    documento: '',
    fecha_nacimiento: '1990-01-01',
    total_casos: 0,
    archivado_en: null,
  },
];

function normalizar(valor: string): string {
  return valor
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

function canonicoDocumento(valor: string): string {
  return valor.toUpperCase().replace(/[ .-]/g, '');
}

function enmascararDocumento(valor: string): string {
  const canonico = canonicoDocumento(valor);
  if (canonico.length <= 4) return '*'.repeat(canonico.length);
  return `${'*'.repeat(canonico.length - 4)}${canonico.slice(-4)}`;
}

/**
 * Réplica sintética del contrato de búsqueda: normaliza nombre sin tildes y exige
 * coincidencia exacta del documento canónico. Los datos son de demostración.
 */
export function buscarIdentidadesSinteticas(
  tipo: TipoBusquedaIdentidad,
  consulta: string,
  incluirArchivados: boolean,
  limite = 20,
  desplazamiento = 0,
): BusquedaIdentidad {
  const tokens = normalizar(consulta).split(' ').filter(Boolean);
  const documento = canonicoDocumento(consulta);
  const coincidencias = identidadesSinteticas
    .filter((item) => item.codigo !== 'PAC-SINID')
    .filter((item) => incluirArchivados || item.archivado_en == null)
    .filter((item) => {
      if (tipo === 'documento') return canonicoDocumento(item.documento) === documento;
      const palabras = normalizar(`${item.nombres} ${item.apellidos}`).split(' ').filter(Boolean);
      return tokens.every((token) => palabras.some((palabra) => palabra.includes(token)));
    })
    .sort((a, b) => a.codigo.localeCompare(b.codigo) || a.id.localeCompare(b.id));
  const items: CoincidenciaIdentidad[] = coincidencias
    .slice(desplazamiento, desplazamiento + limite)
    .map((item) => ({
      id: item.id,
      codigo: item.codigo,
      nombres: item.nombres,
      apellidos: item.apellidos,
      documento_enmascarado: enmascararDocumento(item.documento),
      total_casos: item.total_casos,
      archivado_en: item.archivado_en,
    }));
  return { total: coincidencias.length, incompleta: false, items };
}

export function identidadSintetica(id: string): IdentidadPaciente | null {
  const item = identidadesSinteticas.find(
    (identidad) => identidad.id === id && identidad.codigo !== 'PAC-SINID',
  );
  if (!item) return null;
  return {
    nombres: item.nombres,
    apellidos: item.apellidos,
    documento: item.documento,
    fecha_nacimiento: item.fecha_nacimiento,
  };
}
