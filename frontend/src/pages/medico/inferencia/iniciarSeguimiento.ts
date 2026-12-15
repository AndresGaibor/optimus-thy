import type { Trabajo } from '../../../api/trabajos';
import { ERROR_CARGA_RESULTADOS, mensajeTrabajo, type TrabajoSeguido } from '../seguimientoTipos';

interface AccionesInicio {
  casoId: string;
  detener: () => void;
  guardarTrabajo: (trabajo: TrabajoSeguido) => void;
  completar: (casoId: string) => void | Promise<void>;
  fallar: (mensaje: string) => void;
  programar: (id: string) => void;
  setAnalizando: (imagenId: string | null) => void;
  setEstado: (estado: Trabajo['estado']) => void;
  setImagenId: (imagenId: string | null) => void;
  setInferenciaId: (inferenciaId: string | null) => void;
  setErrorTrabajo: (error: string | null) => void;
}

export function iniciarSeguimiento(
  respuesta: Trabajo,
  imagenId: string,
  acciones: AccionesInicio,
): void {
  acciones.detener();
  acciones.guardarTrabajo({
    id: respuesta.id,
    imagenId,
    inferenciaId: respuesta.inferencia_id ?? null,
  });
  acciones.setImagenId(imagenId);
  acciones.setInferenciaId(respuesta.inferencia_id ?? null);
  acciones.setEstado(respuesta.estado);
  acciones.setErrorTrabajo(
    respuesta.estado === 'error' ? mensajeTrabajo(respuesta.error_detalle) : null,
  );
  if (respuesta.estado === 'pendiente' || respuesta.estado === 'en_proceso') {
    acciones.setAnalizando(imagenId);
    acciones.programar(respuesta.id);
  } else if (respuesta.estado === 'completado') {
    acciones.setAnalizando(null);
    acciones.setErrorTrabajo(null);
    void Promise.resolve(acciones.completar(acciones.casoId)).catch(() => {
      acciones.setErrorTrabajo(ERROR_CARGA_RESULTADOS);
    });
  } else if (respuesta.estado === 'error') {
    acciones.fallar(mensajeTrabajo(respuesta.error_detalle));
  }
}
