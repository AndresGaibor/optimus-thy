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
  pacienteId?: string | undefined;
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
  pacienteId,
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

  const indiceImagen = seleccionada
    ? imagenes.findIndex((imagen) => imagen.id === seleccionada.imagen_id) + 1
    : 0;
  const cambiarImagenDireccion = (direccion: -1 | 1) => {
    if (!seleccionada || imagenes.length < 2) return;
    const indice = imagenes.findIndex((imagen) => imagen.id === seleccionada.imagen_id);
    if (indice < 0) return;
    for (let paso = 1; paso <= imagenes.length; paso += 1) {
      const siguiente = imagenes[(indice + direccion * paso + imagenes.length) % imagenes.length];
      if (!siguiente) continue;
      const candidatos = resultados
        .filter((item) => item.imagen_id === siguiente.id)
        .sort((a, b) => Date.parse(b.creado_en) - Date.parse(a.creado_en));
      if (candidatos[0]) {
        onSeleccionarInferencia(candidatos[0].id);
        return;
      }
    }
  };

  return (
    <section
      className="resultado-caso-seccion flex flex-col gap-3"
      aria-labelledby="resultados-del-caso"
    >
      <h2 id="resultados-del-caso" className="sr-only">
        Resultados del caso
      </h2>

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
          {seleccionada ? (
            <ResultadoInferencia
              key={seleccionada.id}
              inferencia={seleccionada}
              casoId={casoId}
              imagenes={imagenes}
              pacienteId={pacienteId}
              pacienteCodigo={pacienteCodigo}
              casoCodigo={casoCodigo}
              imagen={imagenes.find((imagen) => imagen.id === seleccionada.imagen_id)}
              identificacionEcografia={
                indiceImagen > 0 ? { indice: indiceImagen, total: imagenes.length } : undefined
              }
              onNavegarImagen={cambiarImagenDireccion}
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
