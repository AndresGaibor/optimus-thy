import { Eye, Upload } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Button, Callout, EmptyState, Spinner } from '../../../design-system';
import { InferenciaMiniatura } from './InferenciaMiniatura';
import { DialogoVisor } from '../visor/DialogoVisor';
import { formatearFecha } from '../visor/formato';
import { VisorEstado } from '../visor/VisorEstado';

interface InferenciaSeleccionImagenProps {
  imagenes: ImagenCaso[];
  cargando: boolean;
  error: string | null;
  seleccionadaId: string | null;
  onSeleccionar: (id: string | null) => void;
  onAbrirSubida: () => void;
  onReintentar: () => void;
  onRefrescar: () => Promise<void>;
  subidaBloqueada: boolean;
  seleccionBloqueada: boolean;
  vistaResultado?: ReactNode;
  contexto: { codigoCaso: string; codigoPaciente: string };
}

type EstadoImagen = 'cargando' | 'disponible' | 'error';

/** Previsualización principal y franja de miniaturas de la ecografía elegida. */
export function InferenciaSeleccionImagen({
  imagenes,
  cargando,
  error,
  seleccionadaId,
  onSeleccionar,
  onAbrirSubida,
  onReintentar,
  onRefrescar,
  subidaBloqueada,
  seleccionBloqueada,
  contexto,
  vistaResultado,
}: InferenciaSeleccionImagenProps) {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoImagen>('cargando');
  const [intento, setIntento] = useState(0);
  const seleccionada = imagenes.find((imagen) => imagen.id === seleccionadaId) ?? null;
  const posicion = seleccionada
    ? imagenes.findIndex((imagen) => imagen.id === seleccionada.id) + 1
    : 0;

  useEffect(() => {
    setEstado('cargando');
  }, [seleccionada?.id, seleccionada?.url]);

  useEffect(() => {
    if (
      !cargando &&
      !error &&
      seleccionadaId !== null &&
      !imagenes.some((imagen) => imagen.id === seleccionadaId)
    ) {
      setAviso('La ecografía seleccionada ya no está disponible. Selecciona otra.');
      setAbierto(false);
      onSeleccionar(null);
    }
  }, [imagenes, onSeleccionar, seleccionadaId, cargando, error]);

  const reintentar = () => {
    setEstado('cargando');
    setIntento((valor) => valor + 1);
    void onRefrescar();
  };

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="inferencia-ecografia">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="inferencia-ecografia" className="text-lg font-semibold text-foreground">
            Ecografías del caso
          </h2>
          {seleccionada ? (
            <p className="text-small text-muted-foreground">
              Ecografía {posicion} de {imagenes.length} · {seleccionada.formato.toUpperCase()}
            </p>
          ) : null}
        </div>
        <Button variant="outline" onClick={() => setAbierto(true)} disabled={seleccionada === null}>
          <Eye aria-hidden="true" />
          Abrir visor
        </Button>
      </div>

      {aviso ? (
        <Callout tone="info" role="status">
          {aviso}
        </Callout>
      ) : null}
      {error && imagenes.length > 0 ? (
        <Callout tone="warning" title="Listado de ecografías sin actualizar">
          {error}
        </Callout>
      ) : null}
      {cargando && imagenes.length > 0 ? (
        <p className="text-small text-muted-foreground" role="status">
          Actualizando las ecografías…
        </p>
      ) : null}
      {error && imagenes.length === 0 ? (
        <Callout tone="danger" title="No se pudieron cargar las ecografías" role="alert">
          <Button variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </Button>
        </Callout>
      ) : cargando && imagenes.length === 0 ? (
        <div className="flex items-center justify-center p-10">
          <Spinner size="lg" label="Cargando ecografías" />
        </div>
      ) : imagenes.length === 0 ? (
        <EmptyState
          title="Sin ecografías"
          description="Sube una ecografía PNG o JPEG para poder analizarla."
          action={<Button onClick={onAbrirSubida}>Subir ecografía</Button>}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {vistaResultado ?? (
            <div className="visor-clinical inferencia-preview">
              {seleccionada ? (
                <>
                  {estado === 'disponible' ? null : (
                    <VisorEstado
                      fallo={estado === 'error'}
                      actualizando={cargando}
                      onReintentar={reintentar}
                    />
                  )}
                  <img
                    key={`${seleccionada.id}:${seleccionada.url}:${intento}`}
                    src={seleccionada.url}
                    alt={`Ecografía seleccionada ${seleccionada.formato.toUpperCase()}`}
                    draggable={false}
                    className="inferencia-preview-image"
                    onLoad={() => setEstado('disponible')}
                    onError={() => setEstado('error')}
                  />
                </>
              ) : (
                <p className="inferencia-preview-vacio">
                  Selecciona una ecografía de la franja para preparar el análisis.
                </p>
              )}
            </div>
          )}
          <div className="inferencia-thumb-strip" aria-label="Ecografías del caso">
            {imagenes.map((imagen, indice) => (
              <InferenciaMiniatura
                key={`${imagen.id}:${imagen.url}`}
                imagen={imagen}
                posicion={indice + 1}
                seleccionada={imagen.id === seleccionadaId}
                disabled={seleccionBloqueada}
                onSeleccionar={() => {
                  if (!seleccionBloqueada) onSeleccionar(imagen.id);
                }}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-small text-muted-foreground">
              {seleccionBloqueada
                ? 'La ecografía asociada no cambia mientras el análisis está en curso.'
                : seleccionada
                  ? `Registrada el ${formatearFecha(seleccionada.creado_en)}${
                      seleccionada.ancho > 0 && seleccionada.alto > 0
                        ? ` · ${seleccionada.ancho} × ${seleccionada.alto} px`
                        : ''
                    }`
                  : 'Elige una ecografía para analizarla.'}
            </p>
            <Button variant="outline" size="sm" onClick={onAbrirSubida} disabled={subidaBloqueada}>
              <Upload aria-hidden="true" />
              Subir ecografía
            </Button>
          </div>
        </div>
      )}

      <DialogoVisor
        imagenes={imagenes}
        imagenId={seleccionadaId}
        abierto={abierto && seleccionada !== null}
        onOpenChange={setAbierto}
        onImagenChange={(id) => {
          if (!seleccionBloqueada) onSeleccionar(id);
        }}
        desdeCaso
        contexto={contexto}
        onRefrescarImagenes={onRefrescar}
      />
    </section>
  );
}
