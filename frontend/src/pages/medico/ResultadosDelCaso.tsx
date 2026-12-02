import { useEffect, useState } from 'react';
import { Callout, EmptyState, SupportNotice } from '../../design-system';
import type { ImagenCaso } from '../../api/imagenes';
import { descargarReporte, type Inferencia } from '../../api/resultados';
import { ResultadoInferencia } from './ResultadoInferencia';
import { SelectorInferencia } from './resultados/SelectorInferencia';

interface ResultadosDelCasoProps {
  resultados: Inferencia[];
  casoId: string;
  imagenes: ImagenCaso[];
  /** Inferencia solicitada en la URL; vacía cuando el caso aún no eligió una. */
  inferenciaId: string;
  onSeleccionarInferencia: (id: string) => void;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes: () => Promise<void>;
}

/** Resultados del caso con una sola inferencia activa y su estado persistido en la URL. */
export function ResultadosDelCaso({
  resultados,
  casoId,
  imagenes,
  inferenciaId,
  onSeleccionarInferencia,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadosDelCasoProps) {
  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState(false);

  const solicitada = inferenciaId
    ? (resultados.find((inferencia) => inferencia.id === inferenciaId) ?? null)
    : null;
  const invalida = inferenciaId !== '' && solicitada === null;
  const seleccionada = solicitada ?? (inferenciaId === '' ? (resultados[0] ?? null) : null);

  useEffect(() => {
    const primera = resultados[0];
    if (inferenciaId === '' && primera) {
      onSeleccionarInferencia(primera.id);
    }
  }, [inferenciaId, resultados, onSeleccionarInferencia]);

  useEffect(() => {
    setErrorDescarga(false);
  }, [seleccionada?.id]);

  async function descargar() {
    if (!seleccionada || descargando) return;
    setErrorDescarga(false);
    setDescargando(true);
    try {
      const { contenido, nombre } = await descargarReporte(casoId, seleccionada.id);
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorDescarga(true);
    } finally {
      setDescargando(false);
    }
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="resultados-del-caso">
      <div className="flex flex-col gap-1">
        <h2 id="resultados-del-caso" className="text-lg font-semibold">
          Resultados del caso
        </h2>
        <p className="text-small text-muted-foreground">
          Cada inferencia conserva su resultado; la conclusión médica es independiente.
        </p>
      </div>
      <SupportNotice context="inferencia" compact />

      {resultados.length === 0 ? (
        <EmptyState
          title="Sin inferencias"
          description="Analiza una ecografía para ver el resultado por nódulo."
        />
      ) : (
        <>
          <SelectorInferencia
            inferencias={resultados}
            seleccionadaId={seleccionada?.id ?? null}
            descargando={descargando}
            onSeleccionar={onSeleccionarInferencia}
            onDescargar={() => void descargar()}
          />
          {errorDescarga ? (
            <Callout tone="danger" title="No se pudo descargar el reporte">
              Inténtalo de nuevo; el resultado y la conclusión no cambiaron.
            </Callout>
          ) : null}
          {invalida ? (
            <Callout tone="warning" title="Inferencia no disponible">
              La inferencia solicitada no pertenece a este caso o ya no está disponible. Elige otra
              inferencia para continuar.
            </Callout>
          ) : null}
          {seleccionada ? (
            <ResultadoInferencia
              key={seleccionada.id}
              inferencia={seleccionada}
              casoId={casoId}
              imagen={imagenes.find((imagen) => imagen.id === seleccionada.imagen_id)}
              onRefrescar={onRefrescar}
              onRefrescarImagenes={onRefrescarImagenes}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
