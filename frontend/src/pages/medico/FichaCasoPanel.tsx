import { useCallback, useEffect, useState } from 'react';
import { Button, Callout, Spinner } from '../../design-system';
import type { VersionFicha } from '../../api/fichas';
import { DetalleVersionFicha } from './DetalleVersionFicha';
import { DialogoAccionFicha } from './DialogoAccionFicha';
import { FichaContextProvider, useFichaContext, useFichaContextOpcional } from './FichaContext';
import { FormularioFicha } from './FormularioFicha';
import { HistorialFichaTabla } from './HistorialFichaTabla';
import { finDeFicha } from './fichaEstado';
import { construirCambios, validarFormularioFicha } from './fichaFormulario';
import { useEstadoFicha, type AccionFicha } from './useEstadoFicha';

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

  const resolverResultadoAccion = (
    resultado: Awaited<ReturnType<typeof ficha.ejecutar>>,
  ): boolean => {
    if (resultado.ok) {
      setAccion(null);
      return true;
    }
    if (resultado.conflicto && resultado.estado) {
      contexto.actualizarBaseline(resultado.estado.ficha);
    }
    return false;
  };

  const confirmar = async () => {
    if (!accion || (accion === 'cerrar' && contexto.dirty)) return;
    resolverResultadoAccion(await ficha.ejecutar(accion));
  };

  const guardarYCerrar = async () => {
    const resultado = await guardarBorrador();
    if (!resultado.ok) return;
    resolverResultadoAccion(await ficha.ejecutar('cerrar'));
  };

  const descartarYCerrar = async () => {
    const resultado = await ficha.ejecutar('cerrar');
    if (resolverResultadoAccion(resultado)) {
      contexto.descartar();
    }
  };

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

      <DialogoAccionFicha
        accion={accion}
        codigoCaso={codigoCaso}
        estadoVisible={estadoVisible}
        errorAccion={ficha.errorAccion}
        errorGuardado={ficha.errorGuardado}
        procesando={ficha.procesando}
        dirty={contexto.dirty}
        onOpenChange={(abierto) => {
          if (!abierto) setAccion(null);
        }}
        onConfirmar={() => void confirmar()}
        onGuardarYCerrar={() => void guardarYCerrar()}
        onDescartarYCerrar={() => void descartarYCerrar()}
      />
      <DetalleVersionFicha version={version} onCerrar={() => setVersion(null)} />
    </section>
  );
}
