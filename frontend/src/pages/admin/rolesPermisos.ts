import type { Permiso } from '../../api/roles';

/** Etiquetas legibles de los grupos funcionales de permisos. */
export const GRUPOS_PERMISO: Record<string, string> = {
  ajustes: 'Ajustes',
  auditoria: 'Auditoría',
  caso: 'Casos',
  casos: 'Casos',
  dataset: 'Datasets',
  datasets: 'Datasets',
  documento: 'Documentos',
  documentos: 'Documentos',
  ficha: 'Ficha clínica',
  imagen: 'Imágenes',
  imagenes: 'Imágenes',
  inferencia: 'Inferencia',
  investigacion: 'Investigación',
  paciente: 'Pacientes',
  pacientes: 'Pacientes',
  reporte: 'Reportes',
  reportes: 'Reportes',
  rol: 'Roles y permisos',
  roles: 'Roles y permisos',
  usuario: 'Usuarios',
  usuarios: 'Usuarios',
};

/** Orden funcional de lectura: asistencia clínica, apoyo de IA, administración y cumplimiento. */
const ORDEN: string[] = [
  'paciente',
  'pacientes',
  'ficha',
  'caso',
  'casos',
  'imagen',
  'imagenes',
  'inferencia',
  'dataset',
  'datasets',
  'documento',
  'documentos',
  'reporte',
  'reportes',
  'investigacion',
  'usuario',
  'usuarios',
  'rol',
  'roles',
  'auditoria',
  'ajustes',
];

/** Permisos que coinciden con el grupo y el texto de búsqueda activos. */
export function permisosFiltrados(permisos: Permiso[], busqueda = '', grupo = ''): Permiso[] {
  const termino = busqueda.trim().toLocaleLowerCase('es');
  return permisos.filter((permiso) => {
    if (grupo && grupoDePermiso(permiso.codigo) !== grupo) return false;
    if (!termino) return true;
    return `${permiso.descripcion ?? ''} ${permiso.codigo}`
      .toLocaleLowerCase('es')
      .includes(termino);
  });
}

/** Prefijo del código que identifica el grupo funcional. */
export function grupoDePermiso(codigo: string): string {
  return codigo.split(/[.:]/)[0] ?? codigo;
}

/** Nombre visible del grupo; los prefijos desconocidos se muestran con mayúscula inicial. */
export function etiquetaGrupo(prefijo: string): string {
  const etiqueta = GRUPOS_PERMISO[prefijo];
  if (etiqueta) return etiqueta;
  const legible = prefijo.replace(/[._-]+/g, ' ');
  return legible.charAt(0).toLocaleUpperCase('es') + legible.slice(1);
}

/** Posición funcional del grupo; los desconocidos van al final. */
export function ordenDeGrupo(prefijo: string): number {
  const posicion = ORDEN.indexOf(prefijo);
  return posicion === -1 ? ORDEN.length : posicion;
}

/** Grupos presentes en la matriz, ordenados para explicar el dominio de arriba abajo. */
export function opcionesDeGrupo(permisos: Permiso[]): { valor: string; etiqueta: string }[] {
  const presentes = new Set(permisos.map((permiso) => grupoDePermiso(permiso.codigo)));
  return [...presentes]
    .sort((a, b) => {
      const posicionA = ordenDeGrupo(a);
      const posicionB = ordenDeGrupo(b);
      if (posicionA !== posicionB) return posicionA - posicionB;
      return etiquetaGrupo(a).localeCompare(etiquetaGrupo(b), 'es');
    })
    .map((valor) => ({ valor, etiqueta: etiquetaGrupo(valor) }));
}

/** Diferencia de un rol entre la selección guardada y la actual. */
export function cambiosDeRol(
  rolId: string,
  original: Record<string, string[]>,
  seleccion: Record<string, string[]>,
): number {
  const antes = new Set(original[rolId] ?? []);
  const ahora = new Set(seleccion[rolId] ?? []);
  let total = 0;
  for (const codigo of new Set([...antes, ...ahora])) {
    if (antes.has(codigo) !== ahora.has(codigo)) total += 1;
  }
  return total;
}
