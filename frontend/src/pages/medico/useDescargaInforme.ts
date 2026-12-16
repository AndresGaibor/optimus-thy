import { useCallback, useRef, useState } from 'react';
import {
  descargarReporte,
  descargarReporteConsolidado,
  ErrorDescargaInforme,
  type MotivoErrorDescarga,
} from '../../api/resultados';

export type TipoInforme = 'individual' | 'consolidado';

export interface SolicitudInforme {
  tipo: TipoInforme;
  casoId: string;
  inferenciaId?: string;
  /** Referencia legible de la selección original al iniciar la descarga. */
  etiqueta: string;
}

export interface EstadoDescargaInforme {
  tipo: TipoInforme;
  inferenciaId: string | null;
  etiqueta: string;
  nombre: string | null;
  motivoError: MotivoErrorDescarga | null;
}

/** Descarga de informes individual/consolidado con contexto conservado y error tipificado. */
export function useDescargaInforme() {
  const [estado, setEstado] = useState<EstadoDescargaInforme | null>(null);
  const [cargando, setCargando] = useState<{
    tipo: TipoInforme;
    inferenciaId: string | null;
  } | null>(null);
  const enCurso = useRef(false);
  const ultima = useRef<SolicitudInforme | null>(null);

  const descargar = useCallback(async (solicitud: SolicitudInforme) => {
    if (enCurso.current) return;
    enCurso.current = true;
    ultima.current = solicitud;
    setCargando({ tipo: solicitud.tipo, inferenciaId: solicitud.inferenciaId ?? null });
    try {
      const { contenido, nombre } =
        solicitud.tipo === 'individual' && solicitud.inferenciaId
          ? await descargarReporte(solicitud.casoId, solicitud.inferenciaId)
          : await descargarReporteConsolidado(solicitud.casoId);
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setEstado({
        tipo: solicitud.tipo,
        inferenciaId: solicitud.inferenciaId ?? null,
        etiqueta: solicitud.etiqueta,
        nombre,
        motivoError: null,
      });
    } catch (error) {
      const motivo = error instanceof ErrorDescargaInforme ? error.motivo : 'respuesta';
      setEstado({
        tipo: solicitud.tipo,
        inferenciaId: solicitud.inferenciaId ?? null,
        etiqueta: solicitud.etiqueta,
        nombre: null,
        motivoError: motivo,
      });
    } finally {
      enCurso.current = false;
      setCargando(null);
    }
  }, []);

  const reintentar = useCallback(() => {
    if (ultima.current) void descargar(ultima.current);
  }, [descargar]);

  return { estado, cargando, descargar, reintentar };
}

export function mensajeErrorDescarga(motivo: MotivoErrorDescarga): {
  titulo: string;
  texto: string;
  reintentable: boolean;
} {
  switch (motivo) {
    case 'sesion':
      return {
        titulo: 'Tu sesión expiró',
        texto: 'Inicia sesión de nuevo para descargar el informe.',
        reintentable: false,
      };
    case 'permiso':
      return {
        titulo: 'No tienes permiso para descargar informes PDF',
        texto: 'Solicita el permiso necesario o consulta con administración.',
        reintentable: false,
      };
    case 'no_encontrado':
      return {
        titulo: 'El análisis o el caso ya no está disponible',
        texto: 'Actualiza la página para comprobar el estado actual.',
        reintentable: false,
      };
    case 'sin_analisis':
      return {
        titulo: 'El caso no tiene análisis para incluir',
        texto: 'El informe consolidado necesita al menos un análisis del caso.',
        reintentable: false,
      };
    case 'red':
      return {
        titulo: 'No se pudo conectar para descargar el informe',
        texto: 'Comprueba la conexión e inténtalo de nuevo.',
        reintentable: true,
      };
    case 'servidor':
      return {
        titulo: 'No se pudo generar el informe',
        texto: 'El servidor no completó la generación. Inténtalo de nuevo.',
        reintentable: true,
      };
    case 'respuesta':
      return {
        titulo: 'La descarga no devolvió un PDF válido',
        texto: 'Inténtalo de nuevo; el resultado y la conclusión no cambiaron.',
        reintentable: true,
      };
  }
}
