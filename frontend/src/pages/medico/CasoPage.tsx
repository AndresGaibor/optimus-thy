import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button, Callout, Spinner, Tabs, TabsContent } from '../../design-system';
import { CasoAvisos } from './CasoAvisos';
import { CasoEcografias } from './CasoEcografias';
import { CasoEncabezadoConResumen } from './CasoEncabezadoConResumen';
import { CasoNavegacion } from './CasoNavegacion';
import { normalizarTab } from './casoUtils';
import { ConsentimientosCaso } from './ConsentimientosCaso';
import { CronologiaCaso } from './CronologiaCaso';
import { FichaCasoPanel } from './FichaCasoPanel';
import { FichaContextProvider, useFichaContext } from './FichaContext';
import { GuardiaFicha } from './GuardiaFicha';
import { ResultadosDelCaso } from './ResultadosDelCaso';
import { DialogoSubida } from './inferencia/DialogoSubida';
import { useCasoClinico } from './useCasoClinico';
import { estadoRevision } from './revision';
/** Ruta del caso; el espacio se remonta al cambiar de identificador. */
export function CasoPage() {
  const { casoId = '' } = useParams();
  return <CasoWorkspace key={casoId} casoId={casoId} />;
}
function CasoWorkspace({ casoId }: { casoId: string }) {
  return (
    <FichaContextProvider casoId={casoId}>
      <CasoWorkspaceContenido casoId={casoId} />
    </FichaContextProvider>
  );
}
function CasoWorkspaceContenido({ casoId }: { casoId: string }) {
  const fichaContexto = useFichaContext();
  const [parametros, setParametros] = useSearchParams();
  const caso = useCasoClinico(casoId);
  const [errorExportacion, setErrorExportacion] = useState<string | null>(null);
  const tab = normalizarTab(parametros.get('tab'));
  const inferenciaId = parametros.get('inferencia') ?? '';
  const revision = useMemo(
    () => Object.fromEntries(caso.resultados.map((fila) => [fila.id, estadoRevision(fila)])),
    [caso.resultados],
  );
  useEffect(() => {
    const activo = document.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
    if (typeof activo?.scrollIntoView === 'function') {
      activo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [tab]);

  const cambiarTab = (valor: string) => {
    if (valor === tab) return;
    fichaContexto.solicitarNavegacion(() => {
      setParametros(
        (previos) => {
          const siguientes = new URLSearchParams(previos);
          if (valor === 'ecografias') siguientes.delete('tab');
          else siguientes.set('tab', valor);
          return siguientes;
        },
        { replace: true },
      );
    });
  };
  if (caso.cargandoCaso && caso.caso === null) {
    return <Spinner size="lg" label="Cargando el caso" />;
  }
  if (caso.errorCaso || caso.caso === null) {
    return (
      <section className="flex flex-col gap-4">
        <Callout tone="danger" title="No se pudo cargar el caso" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>{caso.errorCaso ?? 'El caso no está disponible.'}</p>
            <Button variant="secondary" onClick={() => void caso.cargarCaso()}>
              Reintentar
            </Button>
          </div>
        </Callout>
      </section>
    );
  }

  const datosCaso = caso.caso;
  return (
    <section className="caso-page flex flex-col gap-3">
      <GuardiaFicha />
      <CasoEncabezadoConResumen
        caso={datosCaso}
        errorExportacion={errorExportacion}
        onErrorExportacion={setErrorExportacion}
        cargandoCaso={caso.cargandoCaso}
        errorCaso={caso.errorCaso}
        cantidadResultados={caso.resultados.length}
        cargandoResultados={caso.cargandoResultados}
        errorResultados={caso.errorResultados}
      />

      <CasoAvisos
        analizando={caso.analizando}
        errorOperacion={caso.errorOperacion}
        errorConsulta={caso.errorConsulta}
        aviso={caso.aviso}
        onReintentarConsulta={caso.reintentarConsulta}
      />
      <Tabs value={tab} onValueChange={cambiarTab} activationMode="manual">
        <CasoNavegacion />
        <TabsContent value="ecografias" className="mt-3">
          <CasoEcografias
            imagenes={caso.imagenes}
            error={caso.errorImagenes}
            cargando={caso.cargandoImagenes}
            analizando={caso.analizando}
            puedeAnalizar={caso.puedeAnalizar}
            motivoNoAnalizar={caso.motivoNoAnalizar}
            onAnalizar={(imagen) => void caso.analizar(imagen)}
            resultados={caso.resultados}
            onVerResultado={(id) => {
              setParametros(
                (previos) => {
                  const siguientes = new URLSearchParams(previos);
                  siguientes.set('tab', 'resultados');
                  siguientes.set('inferencia', id);
                  return siguientes;
                },
                { replace: true },
              );
            }}
            onRefrescar={async () => {
              await caso.cargarImagenes();
            }}
            onReintentar={() => void caso.cargarImagenes()}
            onSubir={caso.subida.abrir}
            contexto={{
              codigoCaso: datosCaso.codigo,
              codigoPaciente: datosCaso.paciente_codigo,
            }}
            estadoTrabajo={caso.estadoTrabajo}
            trabajoImagenId={caso.trabajoImagenId}
            revision={revision}
            pacienteId={datosCaso.paciente_id}
            cargandoResultados={caso.cargandoResultados}
            errorResultados={caso.errorResultados}
            onReintentarResultados={() => void caso.cargarResultados()}
            imagenInicial={parametros.get('imagen')}
          />
        </TabsContent>

        <TabsContent value="resultados" className="mt-3">
          {caso.errorResultados ? (
            <Callout tone="danger" role="alert">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{caso.errorResultados}</span>
                <Button variant="secondary" size="sm" onClick={() => void caso.cargarResultados()}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          ) : caso.cargandoResultados ? (
            <Spinner label="Cargando los resultados" />
          ) : (
            <ResultadosDelCaso
              resultados={caso.resultados}
              casoId={casoId}
              imagenes={caso.imagenes}
              inferenciaId={inferenciaId}
              pacienteId={datosCaso.paciente_id}
              pacienteCodigo={datosCaso.paciente_codigo}
              casoCodigo={datosCaso.codigo}
              onSeleccionarInferencia={(id) => {
                setParametros(
                  (previos) => {
                    if (normalizarTab(previos.get('tab')) !== 'resultados') return previos;
                    const siguientes = new URLSearchParams(previos);
                    siguientes.set('tab', 'resultados');
                    siguientes.set('inferencia', id);
                    return siguientes;
                  },
                  { replace: true },
                );
              }}
              onRefrescar={async () => {
                await caso.cargarResultados();
              }}
              onRefrescarImagenes={async () => {
                await caso.cargarImagenes();
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="consentimientos" className="mt-3">
          <ConsentimientosCaso
            casoId={casoId}
            consentimientos={caso.consentimientos}
            cargando={caso.cargandoConsentimientos}
            error={caso.errorConsentimientos}
            onReintentar={() => void caso.cargarConsentimientos()}
            onCambio={async () => {
              await Promise.all([caso.cargarConsentimientos(), caso.cargarCaso()]);
            }}
          />
        </TabsContent>

        <TabsContent value="ficha" className="mt-3">
          <FichaCasoPanel casoId={casoId} codigoCaso={datosCaso.codigo} />
        </TabsContent>

        <TabsContent value="cronologia" className="mt-3">
          <CronologiaCaso casoId={casoId} />
        </TabsContent>
      </Tabs>

      <DialogoSubida
        abierto={caso.subida.abierta}
        archivos={caso.subida.archivos}
        guardando={caso.subida.guardando}
        errorReconciliacion={caso.subida.errorReconciliacion}
        onCambiarApertura={caso.subida.cambiarApertura}
        onArchivo={caso.subida.elegir}
        onRechazo={caso.subida.rechazar}
        onQuitar={caso.subida.quitar}
        onSubir={() => void caso.subida.subir()}
      />
    </section>
  );
}
