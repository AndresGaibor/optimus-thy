import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { Callout } from '../../design-system';
import type { EstadoSeguimiento } from './seguimientoTipos';
import { TarjetaEcografia } from './TarjetaEcografia';
import type { EstadoRevision } from './useRevisionResultados';
import { DialogoVisor } from './visor/DialogoVisor';

interface GaleriaImagenesProps {
  imagenes: ImagenCaso[];
  analizando: string | null;
  puedeAnalizar: boolean;
  /** Motivo real por el que no se puede analizar; evita atribuirlo al consentimiento. */
  motivoNoAnalizar?: string | null;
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
}: GaleriaImagenesProps) {
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const disparadores = useRef(new Map<string, HTMLButtonElement>());
  const disparadorOriginal = useRef<HTMLButtonElement | null>(null);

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

  return (
    <div className="flex flex-col gap-4">
      {aviso ? (
        <Callout tone="info" role="status">
          {aviso}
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
                registrarDisparador={registrarDisparador}
              />
            </li>
          );
        })}
      </ul>
      {motivo ? (
        <Callout tone="warning" title="Análisis no disponible">
          {motivo}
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
