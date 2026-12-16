import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Callout, Button, EmptyState } from '../../design-system';
import type { ImagenCaso } from '../../api/imagenes';
import { descargarReporte, type Inferencia } from '../../api/resultados';
import { ResultadoInferencia } from './ResultadoInferencia';
import { SelectorInferencia } from './resultados/SelectorInferencia';

interface ResultadosDelCasoProps {
  resultados: Inferencia[];
  casoId: string;
  imagenes: ImagenCaso[];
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
  const [nombreInforme, setNombreInforme] = useState<string | null>(null);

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
    setNombreInforme(null);
  }, [seleccionada?.id]);

  async function descargar() {
    if (!seleccionada || descargando) return;
    setErrorDescarga(false);
    setNombreInforme(null);
    setDescargando(true);
    try {
      const { contenido, nombre } = await descargarReporte(casoId, seleccionada.id);
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      URL.revokeObjectURL(url);
      setNombreInforme(nombre);
    } catch {
      setErrorDescarga(true);
    } finally {
      setDescargando(false);
    }
  }

  const rutaEcografias = `/medico/casos/${encodeURIComponent(casoId)}?tab=ecografias`;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="resultados-del-caso">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="resultados-del-caso" className="text-lg font-semibold">
          Resultados del caso
        </h2>
        {!invalida && seleccionada ? (
          <Button asChild variant="link" size="sm">
            <a href="#conclusion-medica">Ir a conclusión médica</a>
          </Button>
        ) : null}
      </div>

      {invalida ? (
        <Callout tone="warning" title="Análisis solicitado no disponible">
          El análisis solicitado no pertenece a este caso o ya no está disponible. No se seleccionó
          otro automáticamente.
        </Callout>
      ) : resultados.length === 0 ? (
        <EmptyState
          title="Todavía no hay análisis"
          description="Elige una ecografía para abrir el flujo de análisis; no se iniciará ningún trabajo automáticamente."
          action={
            <Button asChild variant="secondary">
              <Link to={rutaEcografias}>Ir a ecografías</Link>
            </Button>
          }
        />
      ) : (
        <>
          <SelectorInferencia
            inferencias={resultados}
            imagenes={imagenes}
            seleccionadaId={seleccionada?.id ?? null}
            descargando={descargando}
            onSeleccionar={onSeleccionarInferencia}
            onDescargar={() => void descargar()}
          />
          {errorDescarga ? (
            <Callout tone="danger" title="No se pudo descargar el informe PDF">
              Inténtalo de nuevo; el resultado y la conclusión no cambiaron.
            </Callout>
          ) : null}
          {nombreInforme ? (
            <p role="status" className="text-small text-muted-foreground">
              Informe PDF descargado: {nombreInforme}
            </p>
          ) : null}
          {invalida ? null : seleccionada ? (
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
