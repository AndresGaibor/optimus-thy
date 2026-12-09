import { API_URL } from './client';

export interface TableroAdministrador {
  total_eventos: number;
  volumen: {
    pacientes: number;
    casos: number;
    imagenes: number;
    inferencias: number;
    usuarios: number;
  };
  actividad: { accion: string; total: number; ultima: string }[];
  actividad_modulo: { modulo: string; total: number }[];
  actividad_diaria: { fecha: string; total: number }[];
  servicios: {
    nombre: 'base_datos' | 'servicio_ia' | 'almacenamiento';
    estado: 'ok' | 'degradado' | 'caido';
    detalle?: string;
  }[];
}

export async function obtenerTablero(
  dias = 7,
  escenario?: string | null,
): Promise<TableroAdministrador> {
  const parametros = new URLSearchParams({ dias: String(dias) });
  if (escenario) parametros.set('escenario', escenario);
  const respuesta = await fetch(`${API_URL}/administrador/tablero?${parametros.toString()}`, {
    credentials: 'include',
  });
  if (!respuesta.ok) throw new Error('No se pudo cargar el tablero.');
  return (await respuesta.json()) as TableroAdministrador;
}
