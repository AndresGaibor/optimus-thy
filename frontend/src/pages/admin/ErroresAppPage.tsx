import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTROS_ERRORES_VACIOS,
  listarErroresApp,
  obtenerErrorApp,
  resolverErrorApp,
  type ErrorAppDetalle,
  type ErrorAppGrupo,
  type ErrorAppLista,
  type FiltrosErroresApp,
} from '../../api/observabilidad';
import {
  Button,
  Callout,
  Dialog,
  EmptyState,
  PageHeader,
  Pagination,
  Skeleton,
} from '../../design-system';
import { ErroresAppDetalle } from './ErroresAppDetalle';
import { ErroresAppFiltros } from './ErroresAppFiltros';
import { ErroresAppTabla } from './ErroresAppTabla';

const LIMITE = 25;

export function ErroresAppPage() {
  const [filtros, setFiltros] = useState<FiltrosErroresApp>(FILTROS_ERRORES_VACIOS);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [datos, setDatos] = useState<ErrorAppLista | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<ErrorAppGrupo | null>(null);
  const [detalle, setDetalle] = useState<ErrorAppDetalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null);
  const [resolviendo, setResolviendo] = useState(false);
  const generacion = useRef(0);
  const generacionDetalle = useRef(0);

  const cargar = useCallback(
    async (mostrarCarga = true) => {
      const actual = ++generacion.current;
      if (mostrarCarga) setCargando(true);
      const resultado = await listarErroresApp(filtros, LIMITE, desplazamiento);
      if (actual !== generacion.current) return;
      if (resultado.ok) {
        setDatos(resultado.data);
        setErrorLista(null);
      } else {
        setErrorLista(resultado.error);
      }
      setCargando(false);
    },
    [filtros, desplazamiento],
  );

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cambiarFiltros = (nuevos: FiltrosErroresApp) => {
    setFiltros(nuevos);
    setDesplazamiento(0);
  };

  const abrirDetalle = useCallback(async (grupo: ErrorAppGrupo) => {
    const actual = ++generacionDetalle.current;
    setSeleccionado(grupo);
    setDetalle(null);
    setErrorDetalle(null);
    setCargandoDetalle(true);
    const resultado = await obtenerErrorApp(grupo.huella);
    if (actual !== generacionDetalle.current) return;
    if (resultado.ok) setDetalle(resultado.data);
    else setErrorDetalle(resultado.error);
    setCargandoDetalle(false);
  }, []);

  const cerrarDetalle = () => {
    generacionDetalle.current += 1;
    setSeleccionado(null);
    setDetalle(null);
    setErrorDetalle(null);
    setCargandoDetalle(false);
  };

  const resolver = useCallback(async () => {
    if (!seleccionado || resolviendo) return;
    setResolviendo(true);
    setErrorDetalle(null);
    const resultado = await resolverErrorApp(seleccionado.huella);
    if (!resultado.ok) {
      setErrorDetalle(resultado.error);
      setResolviendo(false);
      return;
    }
    const actualizado = await obtenerErrorApp(seleccionado.huella);
    if (actualizado.ok) {
      setDetalle(actualizado.data);
      setSeleccionado(actualizado.data);
    }
    setResolviendo(false);
    void cargar(false);
  }, [cargar, resolviendo, seleccionado]);

  const hayFiltros = filtros.origen !== '' || filtros.estado !== '';
  const errores = datos?.items ?? [];
  const total = datos?.total ?? 0;
  const cargandoInicial = cargando && datos === null;

  return (
    <section aria-busy={cargando} className="@container flex flex-col gap-5">
      <PageHeader
        eyebrow="Administrador"
        title="Errores"
        description="Errores inesperados de frontend y backend, agrupados por huella. Los datos sensibles se redactan antes de guardarse."
        actions={
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => void cargar()}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Actualizar
          </Button>
        }
      />
      <ErroresAppFiltros filtros={filtros} onCambio={cambiarFiltros} />
      <p role="status" aria-live="polite" className="sr-only">
        {cargando ? 'Cargando errores…' : `${total} ${total === 1 ? 'error' : 'errores'}`}
      </p>

      {errorLista ? (
        <Callout tone="danger" title="No se pudieron cargar los errores" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>{errorLista}</p>
            <Button variant="secondary" size="sm" onClick={() => void cargar()}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {cargandoInicial ? (
        <div aria-hidden="true" className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((indice) => (
            <Skeleton key={indice} className="h-14 border border-border" />
          ))}
        </div>
      ) : null}

      {!cargandoInicial && datos && errores.length === 0 ? (
        <EmptyState
          as="h2"
          title={hayFiltros ? 'Sin coincidencias' : 'Sin errores registrados'}
          description={
            hayFiltros
              ? 'Ningún error coincide con los filtros aplicados. Ajusta el origen o el estado.'
              : 'Todavía no se ha registrado ningún error inesperado.'
          }
          {...(hayFiltros
            ? {
                action: (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => cambiarFiltros(FILTROS_ERRORES_VACIOS)}
                  >
                    Limpiar filtros
                  </Button>
                ),
              }
            : {})}
        />
      ) : null}

      {!cargandoInicial && datos && errores.length > 0 ? (
        <div className="flex flex-col gap-3">
          <ErroresAppTabla errores={errores} onVerDetalle={(grupo) => void abrirDetalle(grupo)} />
          <Pagination
            total={total}
            limit={LIMITE}
            offset={desplazamiento}
            onOffsetChange={setDesplazamiento}
            itemLabel="error"
          />
        </div>
      ) : null}

      <Dialog
        open={seleccionado !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarDetalle();
        }}
        side="right"
        title={seleccionado ? `Detalle de ${seleccionado.tipo ?? 'error'}` : 'Detalle del error'}
        description="Información técnica saneada del error agrupado."
        footer={
          detalle ? (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-small text-muted-foreground">
                {detalle.resuelto ? 'Error resuelto' : 'Pendiente de resolver'}
              </span>
              {!detalle.resuelto ? (
                <Button size="sm" loading={resolviendo} onClick={() => void resolver()}>
                  Marcar como resuelto
                </Button>
              ) : null}
            </div>
          ) : null
        }
      >
        <ErroresAppDetalle
          detalle={detalle}
          cargando={cargandoDetalle}
          error={errorDetalle}
          onReintentar={() => {
            if (seleccionado) void abrirDetalle(seleccionado);
          }}
        />
      </Dialog>
    </section>
  );
}
