import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { Button, Callout } from '../../design-system';
import type { EstadoSeguimiento } from './seguimientoTipos';
import { TarjetaEcografia } from './TarjetaEcografia';
import type { EstadoRevision } from './revision';
import { DialogoVisor } from './visor/DialogoVisor';

interface GaleriaImagenesProps {
  imagenes: ImagenCaso[];
  analizando: string | null;
  puedeAnalizar: boolean;
  /** Motivo real por el que no se puede analizar; evita atribuirlo al consentimiento. */
  motivoNoAnalizar?: string | null;
  /** Solo se invoca tras confirmar «Nuevo análisis»; «Abrir análisis» solo navega. */
  onAnalizar: (imagen: ImagenCaso) => void;
  /** Análisis del caso, el más reciente primero; muestra el veredicto en cada tarjeta. */
  resultados?: Inferencia[];
  onVerResultado?: (inferenciaId: string) => void;
  /** Refresca el listado para renovar URLs firmadas. */
  onRefrescarImagenes?: () => Promise<void>;
  /** Códigos disponibles para el encabezado del visor. */
  contexto?: { codigoCaso?: string; codigoPaciente?: string };
  /** La galería pertenece a la página del caso. */
  desdeCaso?: boolean;
  /** Estado del trabajo en curso, para distinguir el fallo de esta ecografía. */
  estadoTrabajo?: EstadoSeguimiento;
  /** Ecografía cuyo trabajo terminó con error. */
  trabajoImagenId?: string | null;
  /** Revisión médica por inferencia, consultada solo cuando existe el resultado. */
  revision?: Record<string, EstadoRevision>;
  /** Paciente propietario del caso; necesario para la ruta canónica del análisis. */
  pacienteId?: string | undefined;
  /** La consulta de resultados sigue en curso. */
  cargandoResultados?: boolean;
  /** La consulta de resultados falló; no equivale a «Sin analizar». */
  errorResultados?: string | null;
  onReintentarResultados?: (() => void) | undefined;
  /** Imagen solicitada por enlace exacto de cronología u otra ruta. */
  imagenInicial?: string | null | undefined;
}

/** Galería de ecografías con una única estación de visualización. */
export function GaleriaImagenes({
  imagenes,
  analizando,
  puedeAnalizar,
  motivoNoAnalizar,
  onAnalizar,
  resultados = [],
  onVerResultado,
  onRefrescarImagenes,
  contexto,
  desdeCaso = true,
  estadoTrabajo = null,
  trabajoImagenId = null,
  revision = {},
  pacienteId,
  cargandoResultados = false,
  errorResultados = null,
  onReintentarResultados,
  imagenInicial = null,
}: GaleriaImagenesProps) {
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const disparadores = useRef(new Map<string, HTMLButtonElement>());
  const disparadorOriginal = useRef<HTMLButtonElement | null>(null);
  const imagenInicialAplicada = useRef<string | null>(null);

  useEffect(() => {
    if (!imagenInicial || imagenes.length === 0) return;
    if (imagenInicialAplicada.current === imagenInicial) return;
    imagenInicialAplicada.current = imagenInicial;
    if (imagenes.some((imagen) => imagen.id === imagenInicial)) {
      disparadorOriginal.current = disparadores.current.get(imagenInicial) ?? null;
      setSeleccionadaId(imagenInicial);
      setAviso(null);
      setAbierto(true);
    } else {
      setAviso('La ecografía solicitada no está disponible en este caso. Elige otra ecografía.');
    }
  }, [imagenInicial, imagenes]);

  const registrarDisparador = useCallback((id: string, elemento: HTMLButtonElement | null) => {
    if (elemento) disparadores.current.set(id, elemento);
    else disparadores.current.delete(id);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    if (seleccionadaId !== null && imagenes.some((imagen) => imagen.id === seleccionadaId)) {
      return;
    }
    if (imagenes.length === 0) {
      setAbierto(false);
      setAviso('La imagen seleccionada ya no está disponible. Elige otra ecografía.');
      return;
    }
    setSeleccionadaId(imagenes[0]!.id);
    setAviso(
      'La imagen seleccionada ya no está disponible; se muestra la primera ecografía actual.',
    );
  }, [abierto, imagenes, seleccionadaId]);

  const abrir = (id: string, disparador?: HTMLButtonElement) => {
    disparadorOriginal.current = disparador ?? disparadores.current.get(id) ?? null;
    setSeleccionadaId(id);
    setAviso(null);
    setAbierto(true);
  };

  const cambiarApertura = (valor: boolean) => {
    setAbierto(valor);
    if (valor) return;
    const id = seleccionadaId;
    window.setTimeout(() => {
      const original = disparadorOriginal.current;
      if (original?.isConnected) original.focus();
      else if (id !== null) disparadores.current.get(id)?.focus();
    }, 0);
  };

  const motivo =
    motivoNoAnalizar ??
    (puedeAnalizar ? null : 'El análisis no está disponible con la información actual.');
  const casoId = imagenes[0]?.caso_id ?? '';

  return (
    <div className="flex flex-col gap-4">
      {aviso ? (
        <Callout tone="info" role="status">
          {aviso}
        </Callout>
      ) : null}
      {!pacienteId && imagenes.length > 0 ? (
        <Callout tone="warning" title="No se puede abrir el análisis">
          Falta el identificador del paciente para construir la ruta del análisis; no se iniciará
          ningún trabajo desde aquí.
        </Callout>
      ) : null}
      {cargandoResultados && !errorResultados ? (
        <Callout tone="info" role="status">
          Consultando los análisis del caso…
        </Callout>
      ) : null}
      {errorResultados ? (
        <Callout tone="danger" title="No se pudo verificar el estado de los análisis" role="alert">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              No se pudo verificar si hay análisis previos. No se ofrecerá iniciar otro hasta
              consultar el estado del caso.
            </span>
            {onReintentarResultados ? (
              <Button variant="secondary" size="sm" onClick={onReintentarResultados}>
                Reintentar resultados
              </Button>
            ) : casoId ? (
              <Button asChild variant="secondary" size="sm">
                <Link to={`/medico/casos/${encodeURIComponent(casoId)}?tab=resultados`}>
                  Ir a resultados
                </Link>
              </Button>
            ) : null}
          </div>
        </Callout>
      ) : null}
      <p className="text-small text-muted-foreground">
        Las etiquetas del modelo son resultados de apoyo sujetos a revisión médica; no son
        diagnósticos confirmados.
      </p>
      <ul className="visor-gallery-grid">
        {imagenes.map((imagen, indice) => {
          const resultado = resultados.find((r) => r.imagen_id === imagen.id);
          return (
            <li key={imagen.id}>
              <TarjetaEcografia
                imagen={imagen}
                posicion={indice + 1}
                analizando={analizando}
                puedeAnalizar={puedeAnalizar}
                onAbrir={(disparador) => abrir(imagen.id, disparador)}
                onAnalizar={() => onAnalizar(imagen)}
                resultado={resultado}
                onVerResultado={onVerResultado}
                revision={resultado ? revision[resultado.id] : undefined}
                fallido={estadoTrabajo === 'error' && trabajoImagenId === imagen.id}
                cargandoResultados={cargandoResultados}
                errorResultados={errorResultados}
                pacienteId={pacienteId}
                registrarDisparador={registrarDisparador}
              />
            </li>
          );
        })}
      </ul>
      {motivo ? (
        <Callout tone="warning" title="Análisis no disponible">
          <div className="flex flex-col gap-2">
            <p>{motivo}</p>
            {/consent/i.test(motivo) && casoId ? (
              <Button asChild variant="link" size="sm" className="h-auto justify-start px-0">
                <Link to={`/medico/casos/${encodeURIComponent(casoId)}?tab=consentimientos`}>
                  Ir a consentimientos
                </Link>
              </Button>
            ) : null}
          </div>
        </Callout>
      ) : null}
      <DialogoVisor
        imagenes={imagenes}
        imagenId={seleccionadaId}
        abierto={abierto && seleccionadaId !== null}
        onOpenChange={cambiarApertura}
        onImagenChange={setSeleccionadaId}
        desdeCaso={desdeCaso}
        {...(contexto ? { contexto } : {})}
        {...(onRefrescarImagenes ? { onRefrescarImagenes } : {})}
      />
    </div>
  );
}
