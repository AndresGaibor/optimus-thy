import { useRef, useState } from 'react';
import { ErrorSubida, subirImagen } from '../../../api/imagenes';
import {
  agregarArchivos,
  clave,
  motivoDeRechazo,
  type ArchivoEnSubida,
  type EstadoArchivo,
  type OpcionesSubida,
  type SubidaEcografia,
} from './subidaArchivos';

export function useSubidaEcografia({ casoId, alSubir }: OpcionesSubida): SubidaEcografia {
  const [abierta, setAbierta] = useState(false);
  const [archivos, setArchivos] = useState<ArchivoEnSubida[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [errorReconciliacion, setErrorReconciliacion] = useState<string | null>(null);
  const enviando = useRef(false);

  function marcar(objetivo: File, estado: EstadoArchivo, mensaje: string | null) {
    const buscada = clave(objetivo);
    setArchivos((actuales) =>
      actuales.map((item) =>
        clave(item.archivo) === buscada ? { ...item, estado, error: mensaje } : item,
      ),
    );
  }

  async function subir() {
    if (enviando.current || casoId === '') return;
    const pendientes = archivos.filter(
      (item) => item.estado === 'en_cola' || item.estado === 'error',
    );
    if (pendientes.length === 0) return;
    const huboRechazos = archivos.some((item) => item.estado === 'rechazado');
    enviando.current = true;
    setGuardando(true);
    setErrorReconciliacion(null);
    let subidas = 0;
    let fallos = 0;
    let inciertas = 0;
    let reconciliacionFallo = false;
    try {
      for (const item of pendientes) {
        marcar(item.archivo, 'subiendo', null);
        try {
          await subirImagen(casoId, item.archivo);
          marcar(item.archivo, 'lista', null);
          subidas += 1;
        } catch (error) {
          if (error instanceof ErrorSubida && error.tipo === 'incierta') {
            marcar(item.archivo, 'incierta', error.message);
            inciertas += 1;
          } else {
            marcar(
              item.archivo,
              'error',
              error instanceof Error
                ? error.message
                : 'No se pudo subir este archivo. Revisa que sea PNG o JPEG de hasta 15 MB y reintenta.',
            );
            fallos += 1;
          }
        }
      }
      if (subidas > 0 || inciertas > 0) {
        try {
          await alSubir(subidas);
        } catch {
          reconciliacionFallo = true;
          setErrorReconciliacion(
            'No se pudo refrescar el listado. Recarga el caso para confirmar el estado de los archivos.',
          );
        }
      }
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
    if (fallos === 0 && inciertas === 0 && !huboRechazos && !reconciliacionFallo) {
      setAbierta(false);
      setArchivos([]);
    }
  }

  function abrir() {
    if (enviando.current) return;
    setArchivos([]);
    setErrorReconciliacion(null);
    setAbierta(true);
  }

  function elegir(files: File[]) {
    if (enviando.current) return;
    setArchivos((actuales) => {
      const existentes = new Set(actuales.map((item) => clave(item.archivo)));
      const nuevos: ArchivoEnSubida[] = [];
      for (const archivo of files) {
        const identificador = clave(archivo);
        if (existentes.has(identificador)) continue;
        existentes.add(identificador);
        const motivo = motivoDeRechazo(archivo);
        nuevos.push({
          archivo,
          estado: motivo === null ? 'en_cola' : 'rechazado',
          error: motivo,
        });
      }
      return [...actuales, ...nuevos];
    });
  }

  function rechazar(files: File[]) {
    if (enviando.current || files.length === 0) return;
    setArchivos((actuales) =>
      agregarArchivos(actuales, files, 'rechazado', 'Solo se aceptan imágenes PNG o JPEG.'),
    );
  }

  function quitar(archivo: File) {
    if (enviando.current) return;
    const buscada = clave(archivo);
    setArchivos((actuales) =>
      actuales.filter((item) => clave(item.archivo) !== buscada || item.estado === 'lista'),
    );
  }

  function cambiarApertura(abierto: boolean) {
    if (!abierto && enviando.current) return;
    setAbierta(abierto);
    if (!abierto) {
      setArchivos([]);
      setErrorReconciliacion(null);
    }
  }

  return {
    abierta,
    archivos,
    guardando,
    errorReconciliacion,
    subir,
    abrir,
    elegir,
    rechazar,
    quitar,
    cambiarApertura,
  };
}
