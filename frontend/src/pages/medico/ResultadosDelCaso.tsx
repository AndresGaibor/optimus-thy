import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, EmptyState } from '../../design-system';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { useSesionOpcional } from '../../session/SessionContext';
import { ResultadoInferencia } from './ResultadoInferencia';
import { SelectorInferencia } from './resultados/SelectorInferencia';
import { mensajeErrorDescarga, useDescargaInforme } from './useDescargaInforme';
import { partesFechaHora } from './resultadosFormato';

interface ResultadosDelCasoProps {
  resultados: Inferencia[];
  casoId: string;
  imagenes: ImagenCaso[];
  inferenciaId: string;
  pacienteCodigo?: string | undefined;
  casoCodigo?: string | undefined;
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
  pacienteCodigo,
  casoCodigo,
  onSeleccionarInferencia,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadosDelCasoProps) {
  const sesion = useSesionOpcional();
  const puedeDescargar = sesion === null ? true : sesion.permisos.includes('reporte.generar');
  const { estado, cargando, descargar, reintentar } = useDescargaInforme();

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

  const descargandoIndividual =
    cargando?.tipo === 'individual' && cargando.inferenciaId === (seleccionada?.id ?? null);
  const descargandoConsolidado = cargando?.tipo === 'consolidado';
  const estadoVisible =
    estado && (estado.tipo === 'consolidado' || estado.inferenciaId === (seleccionada?.id ?? null))
      ? estado
      : null;
  const errorVisible =
    estadoVisible?.motivoError != null
      ? { mensaje: mensajeErrorDescarga(estadoVisible.motivoError), estado: estadoVisible }
      : null;

  function etiquetaSeleccionada(inferencia: Inferencia): string {
    return `${partesFechaHora(inferencia.creado_en).completa} · ${inferencia.modelo.nombre} ${inferencia.modelo.version}`;
  }

  function descargarIndividual() {
    if (!seleccionada || !puedeDescargar) return;
    void descargar({
      tipo: 'individual',
      casoId,
      inferenciaId: seleccionada.id,
      etiqueta: etiquetaSeleccionada(seleccionada),
    });
  }

  function descargarConsolidado() {
    if (!puedeDescargar || resultados.length === 0) return;
    void descargar({
      tipo: 'consolidado',
      casoId,
      etiqueta: `Caso ${casoCodigo ?? casoId}`,
    });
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

      {!puedeDescargar ? (
        <p role="status" className="text-sm text-muted-foreground">
          No tienes permiso para descargar informes PDF.
        </p>
      ) : null}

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
            descargando={descargandoIndividual}
            descargandoConsolidado={descargandoConsolidado}
            puedeDescargar={puedeDescargar}
            revisionPendiente={seleccionada?.revisada === false}
            onSeleccionar={onSeleccionarInferencia}
            onDescargar={descargarIndividual}
            onDescargarConsolidado={descargarConsolidado}
          />
          {errorVisible ? (
            <Callout tone="danger" title={errorVisible.mensaje.titulo} role="alert">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  Informe solicitado: {errorVisible.estado.etiqueta}. {errorVisible.mensaje.texto}
                </span>
                {errorVisible.mensaje.reintentable ? (
                  <Button variant="secondary" size="sm" onClick={reintentar}>
                    Reintentar
                  </Button>
                ) : null}
              </div>
            </Callout>
          ) : null}
          {estadoVisible && estadoVisible.nombre !== null ? (
            <p role="status" className="text-small text-muted-foreground">
              Descarga iniciada: {estadoVisible.nombre} · {estadoVisible.etiqueta}
            </p>
          ) : null}
          {invalida ? null : seleccionada ? (
            <ResultadoInferencia
              key={seleccionada.id}
              inferencia={seleccionada}
              casoId={casoId}
              imagenes={imagenes}
              pacienteCodigo={pacienteCodigo}
              casoCodigo={casoCodigo}
              imagen={imagenes.find((imagen) => imagen.id === seleccionada.imagen_id)}
              analisisReferencia={
                resultados.some((item) => item.id === seleccionada.id)
                  ? `Análisis ${resultados.findIndex((item) => item.id === seleccionada.id) + 1} de ${resultados.length}`
                  : undefined
              }
              onRefrescar={onRefrescar}
              onRefrescarImagenes={onRefrescarImagenes}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
