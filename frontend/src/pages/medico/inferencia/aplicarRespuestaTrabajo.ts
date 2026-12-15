import type { Trabajo } from '../../../api/trabajos';
import { ERROR_CARGA_RESULTADOS, mensajeTrabajo } from '../seguimientoTipos';

interface AccionesRespuesta {
  casoId: string;
  imagenId: string;
  alCompletar: (casoId: string) => void | Promise<void>;
  alFallar: (mensaje: string) => void;
  programar: (id: string) => void;
  setEstado: (estado: Trabajo['estado']) => void;
  setAnalizando: (imagenId: string | null) => void;
  setErrorTrabajo: (error: string | null) => void;
  setErrorConsulta: (error: string | null) => void;
}

export async function aplicarRespuestaTrabajo(
  respuesta: Trabajo,
  acciones: AccionesRespuesta,
): Promise<void> {
  acciones.setEstado(respuesta.estado);
  acciones.setErrorConsulta(null);
  if (respuesta.estado === 'completado') {
    acciones.setAnalizando(null);
    acciones.setErrorTrabajo(null);
    try {
      await acciones.alCompletar(acciones.casoId);
    } catch {
      acciones.setErrorTrabajo(ERROR_CARGA_RESULTADOS);
    }
  } else if (respuesta.estado === 'error') {
    const mensaje = mensajeTrabajo(respuesta.error_detalle);
    acciones.setAnalizando(null);
    acciones.setErrorTrabajo(mensaje);
    acciones.alFallar(mensaje);
  } else {
    acciones.setAnalizando(acciones.imagenId);
    acciones.programar(respuesta.id);
  }
}
