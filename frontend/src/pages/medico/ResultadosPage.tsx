import { useCallback, useState } from 'react';
import { PageHeader } from '../../design-system';
import type { ResultadoGuardado } from '../../api/resultados';
import { useSesionOpcional } from '../../session/SessionContext';
import { puedeEscribirConclusion } from '../../session/permisos';
import { ConclusionMedica } from './ConclusionMedica';
import { ResultadosEstadoLista } from './ResultadosEstadoLista';
import { ResultadosListado } from './ResultadosListado';
import { rangoPeriodo } from './resultadosFormato';
import { ERROR_RANGO, useResultadosGuardados } from './useResultadosGuardados';
import { useDescargaReporte } from './useDescargaReporte';
import { useFiltrosResultadosUrl } from './useFiltrosResultadosUrl';

/** Resultados institucionales con filtros, tabla y paginación en una sola superficie. */
export function ResultadosPage() {
  const {
    pacienteId,
    setPacienteId,
    pacienteCodigo,
    setPacienteCodigo,
    desde,
    setDesde,
    hasta,
    setHasta,
    periodo,
    setPeriodo,
    clase,
    setClase,
    revision,
    setRevision,
    orden,
    setOrden,
    direccion,
    setDireccion,
    desplazamiento,
    setDesplazamiento,
  } = useFiltrosResultadosUrl();
  const { descargandoId, errorDescarga, descargar } = useDescargaReporte();
  const [conclusionDe, setConclusionDe] = useState<ResultadoGuardado | null>(null);
  const [avisoConclusion, setAvisoConclusion] = useState(false);
  const sesion = useSesionOpcional();
  const puedeEscribir = puedeEscribirConclusion(sesion?.permisos);

  const rangoInvalido = desde !== '' && hasta !== '' && desde > hasta;
  const filtrosActivos = Boolean(
    pacienteId || desde || hasta || clase || revision || periodo !== 'todas',
  );

  const { resultados, total, cargando, error, recargar } = useResultadosGuardados({
    paciente: pacienteId,
    desde,
    hasta,
    clase,
    estadoRevision: revision,
    orden,
    direccion,
    desplazamiento,
    rangoValido: !rangoInvalido,
  });

  const cambiarFiltro = useCallback(
    (actualizar: () => void) => {
      actualizar();
      setDesplazamiento(0);
    },
    [setDesplazamiento],
  );

  const limpiarFiltros = useCallback(() => {
    setPacienteId('');
    setPacienteCodigo('');
    setDesde('');
    setHasta('');
    setClase('');
    setRevision('');
    setPeriodo('todas');
    setDesplazamiento(0);
  }, [
    setPacienteId,
    setPacienteCodigo,
    setDesde,
    setHasta,
    setClase,
    setRevision,
    setPeriodo,
    setDesplazamiento,
  ]);

  const errorRango = rangoInvalido ? ERROR_RANGO : null;
  const indiceConclusion = conclusionDe
    ? resultados.findIndex((item) => item.id === conclusionDe.id)
    : -1;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Resultados" />
      <h2 className="sr-only">Listado de resultados</h2>
      <ResultadosEstadoLista
        total={total}
        cargando={cargando}
        error={error}
        rangoInvalido={rangoInvalido}
        avisoConclusion={avisoConclusion}
        errorDescarga={errorDescarga}
      />

      <ResultadosListado
        filtros={{
          pacienteId,
          pacienteCodigo,
          desde,
          hasta,
          clase,
          revision,
          periodo,
          puedeLimpiar: filtrosActivos,
          errorRango,
          onPaciente: (id, codigo) =>
            cambiarFiltro(() => {
              setPacienteId(id);
              setPacienteCodigo(codigo);
            }),
          onQuitarPaciente: () =>
            cambiarFiltro(() => {
              setPacienteId('');
              setPacienteCodigo('');
            }),
          onDesde: (valor) =>
            cambiarFiltro(() => {
              setPeriodo('personalizado');
              setDesde(valor);
            }),
          onHasta: (valor) =>
            cambiarFiltro(() => {
              setPeriodo('personalizado');
              setHasta(valor);
            }),
          onClase: (valor) => cambiarFiltro(() => setClase(valor)),
          onRevision: (valor) => cambiarFiltro(() => setRevision(valor)),
          onPeriodo: (valor) =>
            cambiarFiltro(() => {
              setPeriodo(valor);
              if (valor === 'todas') {
                setDesde('');
                setHasta('');
              } else if (valor === '7' || valor === '30') {
                const rango = rangoPeriodo(Number(valor) as 7 | 30);
                setDesde(rango.desde);
                setHasta(rango.hasta);
              }
            }),
          onLimpiar: limpiarFiltros,
        }}
        resultados={resultados}
        total={total}
        cargando={cargando}
        error={error}
        errorRango={errorRango}
        orden={orden}
        direccion={direccion}
        desplazamiento={desplazamiento}
        descargandoId={descargandoId}
        onOffsetChange={setDesplazamiento}
        onRecargar={recargar}
        onOrden={(nuevo, nuevaDireccion) => {
          setOrden(nuevo);
          setDireccion(nuevaDireccion);
          setDesplazamiento(0);
        }}
        onDescargar={(resultado) => void descargar(resultado)}
        onConclusion={setConclusionDe}
      />

      {conclusionDe ? (
        <ConclusionMedica
          abierta
          onAbiertaChange={(abierta) => {
            if (!abierta) setConclusionDe(null);
          }}
          inferencia={conclusionDe}
          puedeEscribir={puedeEscribir}
          contextoClinico={{
            pacienteCodigo: conclusionDe.paciente_codigo,
            casoCodigo: conclusionDe.caso_codigo,
            imagenReferencia: 'Ecografía asociada al resultado del caso',
            inferenciaReferencia:
              indiceConclusion >= 0
                ? `Análisis ${desplazamiento + indiceConclusion + 1} de ${total}`
                : 'Análisis del caso',
          }}
          onRegistrada={() => {
            if (conclusionDe.revisada !== true) {
              setAvisoConclusion(true);
              recargar();
            }
          }}
        />
      ) : null}
    </div>
  );
}
