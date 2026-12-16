import { useCallback, useEffect, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../design-system';
import type { VersionFicha } from '../../api/fichas';
import { DetalleVersionFicha } from './DetalleVersionFicha';
import { FichaContextProvider, useFichaContext, useFichaContextOpcional } from './FichaContext';
import { FormularioFicha } from './FormularioFicha';
import { HistorialFichaTabla } from './HistorialFichaTabla';
import { finDeFicha } from './fichaEstado';
import { construirCambios, validarFormularioFicha } from './fichaFormulario';
import { useEstadoFicha, type AccionFicha } from './useEstadoFicha';

const TITULO: Record<AccionFicha, string> = {
  cerrar: 'Cerrar ficha clínica',
  reabrir: 'Reabrir ficha clínica',
};
const CONFIRMAR: Record<AccionFicha, string> = {
  cerrar: 'Confirmar cierre',
  reabrir: 'Confirmar reapertura',
};
const CONSECUENCIA: Record<AccionFicha, string> = {
  cerrar:
    'Mientras la ficha esté cerrada no se podrán registrar cambios. Podrás reabrirla si hace falta corregir algo.',
  reabrir: 'Al reabrirla vuelven a permitirse cambios y queda constancia de quién lo hizo.',
};

/** Panel de estado, borrador e historial de la ficha clínica del caso. */
export function FichaCasoPanel({ casoId, codigoCaso }: { casoId: string; codigoCaso: string }) {
  const contexto = useFichaContextOpcional();
  if (contexto) return <PanelConContexto casoId={casoId} codigoCaso={codigoCaso} />;
  return (
    <FichaContextProvider casoId={casoId}>
      <PanelConContexto casoId={casoId} codigoCaso={codigoCaso} />
    </FichaContextProvider>
  );
}

function PanelConContexto({ casoId, codigoCaso }: { casoId: string; codigoCaso: string }) {
  const contexto = useFichaContext();
  const ficha = useEstadoFicha(casoId);
  const [accion, setAccion] = useState<AccionFicha | null>(null);
  const [version, setVersion] = useState<VersionFicha | null>(null);

  useEffect(() => {
    if (!ficha.cargandoEstado && !ficha.errorEstado) {
      contexto.inicializar(ficha.estado?.ficha ?? null);
    }
  }, [contexto.inicializar, ficha.cargandoEstado, ficha.errorEstado, ficha.estado]);

  const guardarBorrador = useCallback(async () => {
    if (!contexto.baseline || !contexto.valores) {
      return { ok: false, mensaje: 'La ficha todavía no está lista para guardar.' };
    }
    const errores = validarFormularioFicha(contexto.valores);
    if (Object.keys(errores).length > 0) {
      return { ok: false, mensaje: 'Corrige los campos indicados antes de guardar.' };
    }
    const cambios = construirCambios(contexto.baseline, contexto.valores);
    if (Object.keys(cambios).length === 0) {
      return { ok: false, mensaje: 'No hay cambios que guardar.' };
    }
    const resultado = await ficha.guardar(cambios);
    if (resultado.ok) contexto.confirmarGuardado(resultado.estado?.ficha ?? null);
    else if (resultado.conflicto && resultado.estado)
      contexto.actualizarBaseline(resultado.estado.ficha);
    return { ok: resultado.ok, mensaje: resultado.mensaje };
  }, [contexto, ficha]);

  useEffect(
    () => contexto.registrarGuardar(guardarBorrador),
    [contexto.registrarGuardar, guardarBorrador],
  );

  const estadoVisible =
    ficha.errorEstado || !ficha.estado
      ? 'Estado no disponible'
      : ficha.estado.registrada === false
        ? 'Sin registrar'
        : ficha.estado.cerrada_en !== null
          ? 'Cerrada'
          : 'Abierta';

  const confirmar = async () => {
    if (!accion || (accion === 'cerrar' && contexto.dirty)) return;
    if (await ficha.ejecutar(accion)) setAccion(null);
  };

  const guardarYCerrar = async () => {
    const resultado = await guardarBorrador();
    if (!resultado.ok) return;
    if (await ficha.ejecutar('cerrar')) setAccion(null);
  };

  const descartarYCerrar = async () => {
    if (await ficha.ejecutar('cerrar')) {
      contexto.descartar();
      setAccion(null);
    }
  };

  const accionCierreSucia = accion === 'cerrar' && contexto.dirty;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-card border border-border bg-surface p-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-foreground">Ficha clínica</h2>
          <p className="text-sm text-muted-foreground">
            Estado: <span className="font-medium text-foreground">{estadoVisible}</span>
          </p>
          {ficha.estado?.cerrada_en ? (
            <p className="text-small text-muted-foreground">
              Cerrada el {finDeFicha(ficha.estado.cerrada_en)}
              {ficha.estado.cerrada_por_nombre ? ` por ${ficha.estado.cerrada_por_nombre}` : ''}.
            </p>
          ) : null}
        </div>
        {!ficha.cargandoEstado && !ficha.errorEstado && ficha.estado?.registrada ? (
          <Button
            variant="outline"
            disabled={ficha.procesando}
            onClick={() => setAccion(ficha.estado?.cerrada_en ? 'reabrir' : 'cerrar')}
          >
            {ficha.estado.cerrada_en ? 'Reabrir ficha' : 'Cerrar ficha'}
          </Button>
        ) : null}
      </header>

      {ficha.cargandoEstado ? (
        <div className="flex items-center gap-2 text-muted-foreground" role="status">
          <Spinner /> Cargando el estado de la ficha…
        </div>
      ) : null}
      {ficha.errorEstado ? (
        <div className="flex flex-col gap-3">
          <Callout tone="danger" role="alert">
            {ficha.errorEstado}
          </Callout>
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => void ficha.cargarEstado()}
          >
            Reintentar
          </Button>
        </div>
      ) : null}
      {!ficha.cargandoEstado && !ficha.errorEstado && ficha.estado?.registrada === false ? (
        <Callout tone="info">
          La ficha aún no está registrada; guardar datos clínicos crea su primer registro.
        </Callout>
      ) : null}

      {!ficha.cargandoEstado &&
      !ficha.errorEstado &&
      ficha.estado &&
      contexto.baseline &&
      contexto.valores ? (
        <FormularioFicha
          ficha={ficha.estado.ficha}
          baseline={contexto.baseline}
          valores={contexto.valores}
          errores={contexto.errores}
          dirty={contexto.dirty}
          cerrada={ficha.estado.cerrada_en !== null}
          guardando={ficha.procesando}
          error={ficha.errorGuardado}
          exito={ficha.exitoGuardado}
          setValores={contexto.setValores}
          onGuardar={async () => {
            const resultado = await guardarBorrador();
            return resultado.ok;
          }}
        />
      ) : null}

      <HistorialFichaTabla
        versiones={ficha.versiones}
        cargando={ficha.cargandoHistorial}
        error={ficha.errorHistorial}
        onReintentar={() => void ficha.reintentarHistorial()}
        onVerVersion={setVersion}
      />

      <Dialog
        open={accion !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !ficha.procesando) setAccion(null);
        }}
        title={accion ? TITULO[accion] : ''}
        description={
          accionCierreSucia
            ? 'La ficha tiene cambios sin guardar. Guarda y cierra, descártalos y cierra, o continúa editando.'
            : accion
              ? CONSECUENCIA[accion]
              : undefined
        }
        footer={
          accionCierreSucia ? (
            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <DialogClose asChild>
                <Button variant="secondary" disabled={ficha.procesando}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                variant="secondary"
                onClick={() => void descartarYCerrar()}
                loading={ficha.procesando}
              >
                Descartar cambios y cerrar
              </Button>
              <Button onClick={() => void guardarYCerrar()} loading={ficha.procesando}>
                Guardar y cerrar
              </Button>
            </div>
          ) : (
            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <DialogClose asChild>
                <Button variant="secondary" disabled={ficha.procesando}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button onClick={() => void confirmar()} loading={ficha.procesando}>
                {accion ? CONFIRMAR[accion] : ''}
              </Button>
            </div>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {ficha.errorAccion ? (
            <Callout tone="danger" role="alert">
              {ficha.errorAccion}
            </Callout>
          ) : null}
          {ficha.errorGuardado && accionCierreSucia ? (
            <Callout tone="danger" role="alert">
              {ficha.errorGuardado}
            </Callout>
          ) : null}
          <dl className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Caso</dt>
              <dd className="text-sm font-medium text-foreground">{codigoCaso}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Estado actual</dt>
              <dd className="text-sm text-foreground">{estadoVisible}</dd>
            </div>
          </dl>
        </div>
      </Dialog>
      <DetalleVersionFicha version={version} onCerrar={() => setVersion(null)} />
    </section>
  );
}
