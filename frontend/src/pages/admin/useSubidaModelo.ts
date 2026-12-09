import { useCallback, useRef, useState } from 'react';
import type { EtapaSubida, ProgresoServidor } from '../../api/modelos';
import { mensajeDeFallo, validarPaquete } from './modelosIA';

export interface DatosSubida {
  archivo: File;
  nombre: string;
  version: string;
  alProgreso: (fraccion: number, bytes: number) => void;
  alEtapa: (etapa: EtapaSubida) => void;
  alProgresoServidor: (datos: ProgresoServidor) => void;
}

/** Estado del formulario de subida y su envío, sin depender de la página. */
export function useSubidaModelo(alSubir: (datos: DatosSubida) => Promise<unknown>) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [nombre, setNombre] = useState('');
  const [version, setVersion] = useState('');
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [etapa, setEtapa] = useState<EtapaSubida | null>(null);
  const [progresoServidor, setProgresoServidor] = useState<ProgresoServidor | null>(null);
  const [fraccion, setFraccion] = useState(0);
  const [bytes, setBytes] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);

  const elegir = useCallback((nuevo: File) => {
    const problema = validarPaquete(nuevo);
    if (problema) {
      setErrorArchivo(problema);
      return;
    }
    setArchivo(nuevo);
    setErrorArchivo(null);
    setErrorEnvio(null);
  }, []);

  const rechazar = useCallback(() => {
    setErrorArchivo('El archivo debe ser un paquete ZIP.');
  }, []);

  const quitar = useCallback(() => {
    if (enviandoRef.current) return;
    setArchivo(null);
    setErrorArchivo(null);
    setErrorEnvio(null);
  }, []);

  const limpiar = useCallback(() => {
    setArchivo(null);
    setNombre('');
    setVersion('');
    setErrorArchivo(null);
    setErrorEnvio(null);
    setEtapa(null);
    setProgresoServidor(null);
    setFraccion(0);
    setBytes(0);
  }, []);

  /** Devuelve `true` solo cuando el paquete quedó registrado. */
  const enviar = useCallback(async (): Promise<boolean> => {
    if (enviandoRef.current || !archivo) return false;
    const problema = validarPaquete(archivo);
    if (problema) {
      setErrorArchivo(problema);
      return false;
    }
    enviandoRef.current = true;
    setEnviando(true);
    setErrorEnvio(null);
    setEtapa('preparando');
    setProgresoServidor(null);
    setFraccion(0);
    setBytes(0);
    try {
      await alSubir({
        archivo,
        nombre: nombre.trim(),
        version: version.trim(),
        alProgreso: (valor, transferidos) => {
          setFraccion(valor);
          setBytes(transferidos);
        },
        alEtapa: setEtapa,
        alProgresoServidor: setProgresoServidor,
      });
      limpiar();
      return true;
    } catch (fallo) {
      setErrorEnvio(mensajeDeFallo(fallo, 'No se pudo subir el paquete.'));
      setEtapa(null);
      return false;
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }, [alSubir, archivo, limpiar, nombre, version]);

  return {
    archivo,
    nombre,
    version,
    errorArchivo,
    errorEnvio,
    etapa,
    progresoServidor,
    fraccion,
    bytes,
    enviando,
    setNombre,
    setVersion,
    elegir,
    rechazar,
    quitar,
    limpiar,
    enviar,
  };
}
