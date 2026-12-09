import { useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../design-system';
import type { VersionFicha } from '../../api/fichas';
import { DetalleVersionFicha } from './DetalleVersionFicha';
import { FormularioFicha } from './FormularioFicha';
import { HistorialFichaTabla } from './HistorialFichaTabla';
import { finDeFicha } from './fichaEstado';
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

/** Estado, cierre, reapertura e historial de la ficha clínica del caso. */
export function FichaCasoPanel({ casoId, codigoCaso }: { casoId: string; codigoCaso: string }) {
  const ficha = useEstadoFicha(casoId);
  const [accion, setAccion] = useState<AccionFicha | null>(null);
  const [version, setVersion] = useState<VersionFicha | null>(null);

  const estadoVisible = ficha.errorEstado
    ? 'No disponible'
    : ficha.cargandoEstado
      ? 'Cargando…'
      : !ficha.estado
        ? 'No disponible'
        : ficha.estado.registrada === false
          ? 'No registrada'
          : ficha.estado.cerrada_en != null
            ? 'Cerrada'
            : 'Abierta';

  const confirmar = async () => {
    if (!accion) return;
    if (await ficha.ejecutar(accion)) setAccion(null);
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="rounded-card border border-border bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold text-foreground">Estado de la ficha</h2>
            <p className="text-sm text-muted-foreground">
              Estado actual: <span className="font-medium text-foreground">{estadoVisible}</span>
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
              variant={ficha.estado.cerrada_en ? 'outline' : 'default'}
              onClick={() => setAccion(ficha.estado?.cerrada_en ? 'reabrir' : 'cerrar')}
            >
              {ficha.estado.cerrada_en ? 'Reabrir ficha' : 'Cerrar ficha'}
            </Button>
          ) : null}
        </div>
        {ficha.cargandoEstado ? (
          <div className="mt-4 flex items-center gap-2 text-muted-foreground" role="status">
            <Spinner /> Cargando el estado de la ficha…
          </div>
        ) : null}
        {ficha.errorEstado ? (
          <div className="mt-4 flex flex-col gap-3">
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
          <Callout tone="info" className="mt-4">
            La ficha aún no está registrada; no hay datos que cerrar o reabrir.
          </Callout>
        ) : null}
      </div>

      {!ficha.cargandoEstado && !ficha.errorEstado && ficha.estado ? (
        <FormularioFicha
          ficha={ficha.estado.ficha}
          cerrada={ficha.estado.cerrada_en !== null}
          guardando={ficha.procesando}
          error={ficha.errorGuardado}
          exito={ficha.exitoGuardado}
          onGuardar={(cambios) => void ficha.guardar(cambios)}
        />
      ) : null}

      <HistorialFichaTabla
        versiones={ficha.versiones}
        cargando={ficha.cargandoHistorial}
        error={ficha.errorHistorial}
        onReintentar={() => void ficha.cargarHistorial()}
        onVerVersion={setVersion}
      />

      <Dialog
        open={accion !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !ficha.procesando) setAccion(null);
        }}
        title={accion ? TITULO[accion] : ''}
        description={accion ? CONSECUENCIA[accion] : undefined}
        footer={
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
        }
      >
        <div className="flex flex-col gap-4">
          {ficha.errorAccion ? (
            <Callout tone="danger" role="alert">
              {ficha.errorAccion}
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
