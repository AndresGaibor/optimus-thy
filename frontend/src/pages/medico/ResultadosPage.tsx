import { useCallback, useState } from 'react';
import {
  Button,
  Callout,
  DataPanel,
  EmptyState,
  PageHeader,
  Pagination,
  Spinner,
} from '../../design-system';
import { descargarReporte, type ResultadoGuardado } from '../../api/resultados';
import { ConclusionMedica } from './ConclusionMedica';
import { FiltrosResultados } from './FiltrosResultados';
import { ResultadosTabla } from './resultados/ResultadosTabla';
import { ERROR_RANGO, LIMITE_POR_PAGINA, useResultadosGuardados } from './useResultadosGuardados';

/** Resultados institucionales con filtros, tabla y paginación en una sola superficie. */
export function ResultadosPage() {
  const [pacienteId, setPacienteId] = useState('');
  const [pacienteCodigo, setPacienteCodigo] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [clase, setClase] = useState('');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [descargandoId, setDescargandoId] = useState<string | null>(null);
  const [errorDescarga, setErrorDescarga] = useState(false);
  const [conclusionDe, setConclusionDe] = useState<ResultadoGuardado | null>(null);
  const [avisoConclusion, setAvisoConclusion] = useState(false);

  const rangoInvalido = desde !== '' && hasta !== '' && desde > hasta;
  const { resultados, total, cargando, error, recargar } = useResultadosGuardados({
    paciente: pacienteId,
    desde,
    hasta,
    clase,
    desplazamiento,
    rangoValido: !rangoInvalido,
  });

  const cambiarFiltro = useCallback((actualizar: () => void) => {
    actualizar();
    setDesplazamiento(0);
  }, []);

  const limpiarFiltros = useCallback(() => {
    setPacienteId('');
    setPacienteCodigo('');
    setDesde('');
    setHasta('');
    setClase('');
    setDesplazamiento(0);
  }, []);

  async function descargar(resultado: ResultadoGuardado) {
    if (descargandoId !== null) return;
    setErrorDescarga(false);
    setDescargandoId(resultado.id);
    try {
      const { contenido, nombre } = await descargarReporte(resultado.caso_id, resultado.id);
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrorDescarga(true);
    } finally {
      setDescargandoId(null);
    }
  }

  const errorRango = rangoInvalido ? ERROR_RANGO : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Resultados"
        description="Consulta las inferencias registradas y accede a sus resultados y conclusiones médicas."
      />
      <h2 className="sr-only">Listado de resultados</h2>
      <p className="text-small text-muted-foreground">
        La puntuación del modelo es la probabilidad de su clase ganadora; no está calibrada y no es
        la confianza del detector. Las probabilidades por nódulo y el estado de revisión aparecen en
        el detalle de cada resultado.
      </p>

      {avisoConclusion ? (
        <Callout tone="success" title="Conclusión registrada" role="status">
          La predicción del modelo no cambió y la conclusión quedó guardada.
        </Callout>
      ) : null}
      {errorDescarga ? (
        <Callout tone="danger" title="No se pudo descargar el reporte">
          Inténtalo de nuevo desde las acciones de la inferencia.
        </Callout>
      ) : null}

      <DataPanel
        filters={
          <FiltrosResultados
            pacienteId={pacienteId}
            pacienteCodigo={pacienteCodigo}
            desde={desde}
            hasta={hasta}
            clase={clase}
            errorRango={errorRango}
            onPaciente={(id, codigo) =>
              cambiarFiltro(() => {
                setPacienteId(id);
                setPacienteCodigo(codigo);
              })
            }
            onQuitarPaciente={() =>
              cambiarFiltro(() => {
                setPacienteId('');
                setPacienteCodigo('');
              })
            }
            onDesde={(valor) => cambiarFiltro(() => setDesde(valor))}
            onHasta={(valor) => cambiarFiltro(() => setHasta(valor))}
            onClase={(valor) => cambiarFiltro(() => setClase(valor))}
            onLimpiar={limpiarFiltros}
          />
        }
        footer={
          error === null && !cargando && total > 0 ? (
            <Pagination
              total={total}
              limit={LIMITE_POR_PAGINA}
              offset={desplazamiento}
              onOffsetChange={setDesplazamiento}
              itemLabel="resultado"
            />
          ) : undefined
        }
      >
        {cargando ? (
          <div className="flex justify-center p-10">
            <Spinner size="lg" label="Cargando resultados" />
          </div>
        ) : rangoInvalido ? (
          <p className="p-6 text-sm text-muted-foreground">
            Corrige el rango de fechas para consultar los resultados.
          </p>
        ) : error ? (
          <div className="p-4">
            <Callout tone="danger" title="No se pudieron cargar los resultados" role="alert">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{error}</span>
                <Button variant="secondary" size="sm" onClick={recargar}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          </div>
        ) : resultados.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Sin resultados"
              description="Ajusta los filtros o analiza una ecografía para generar resultados."
            />
          </div>
        ) : (
          <ResultadosTabla
            resultados={resultados}
            descargandoId={descargandoId}
            onDescargar={(resultado) => void descargar(resultado)}
            onConclusion={setConclusionDe}
          />
        )}
      </DataPanel>

      {conclusionDe ? (
        <ConclusionMedica
          abierta
          onAbiertaChange={(abierta) => {
            if (!abierta) setConclusionDe(null);
          }}
          inferencia={conclusionDe}
          onRegistrada={() => setAvisoConclusion(true)}
        />
      ) : null}
    </div>
  );
}
