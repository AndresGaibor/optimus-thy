import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, DataPanel } from '../../design-system';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { Pagination } from '../../design-system/components/molecules/Pagination';
import { Dialog } from '../../design-system/components/organisms/Dialog';
import { exportarBitacora, listarBitacora, type EventoAuditoria } from '../../api/auditoria';
import { listarUsuarios, type Usuario } from '../../api/usuarios';
import { AuditoriaDetalle } from './AuditoriaDetalle';
import { AuditoriaFiltros, FILTROS_VACIOS, type FiltrosAuditoria } from './AuditoriaFiltros';
import { AuditoriaTabla } from './AuditoriaTabla';
import { filtrosConsulta, filtrosDeUrl } from './auditoriaFiltrosUrl';
import { etiquetaEvento } from './etiquetas-evento';

const LIMITE_POR_PAGINA = 50;

export function AuditoriaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [filtros, setFiltros] = useState<FiltrosAuditoria>(() => filtrosDeUrl(searchParams));
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [total, setTotal] = useState(0);
  const [detalle, setDetalle] = useState<EventoAuditoria | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState(false);

  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);

  useEffect(() => {
    void listarUsuarios({ limite: 50 }).then((resultado) => {
      if (resultado.ok) setUsuarios(resultado.data.items);
    });
  }, []);

  const cargar = useCallback(async () => {
    if (rangoInvalido) {
      setEventos([]);
      setTotal(0);
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const datos = await listarBitacora({
        ...filtrosConsulta(filtros),
        limite: LIMITE_POR_PAGINA,
        desplazamiento,
      });
      setEventos(datos.items);
      setTotal(datos.total);
    } catch {
      setError('Revisa la conexión y vuelve a intentarlo.');
      setEventos([]);
      setTotal(0);
    } finally {
      setCargando(false);
    }
  }, [filtros, desplazamiento, rangoInvalido]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cambiarFiltros = useCallback(
    (siguientes: FiltrosAuditoria) => {
      setFiltros(siguientes);
      setDesplazamiento(0);
      setDetalle(null);
      const parametros = new URLSearchParams();
      for (const clave of ['usuario', 'accion', 'recurso', 'desde', 'hasta'] as const) {
        const valor = siguientes[clave];
        if (valor) parametros.set(clave, valor);
      }
      setSearchParams(parametros, { replace: true });
    },
    [setSearchParams],
  );

  const exportar = useCallback(async () => {
    setExportando(true);
    setErrorExportacion(false);
    try {
      await exportarBitacora(filtrosConsulta(filtros));
    } catch {
      setErrorExportacion(true);
    } finally {
      setExportando(false);
    }
  }, [filtros]);

  const correos = new Map(usuarios.map((fila) => [fila.id, fila.correo]));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Auditoría"
        description="Eventos de la institución, más reciente primero. La bitácora es de solo lectura."
        actions={
          <Button
            variant="outline"
            loading={exportando}
            disabled={rangoInvalido}
            onClick={() => void exportar()}
          >
            Exportar CSV
          </Button>
        }
      />

      {rangoInvalido ? (
        <Callout id="bitacora-rango-error" tone="warning" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </Callout>
      ) : null}

      {errorExportacion ? (
        <Callout tone="danger" title="No se pudo exportar la bitácora">
          Reintenta la operación; la exportación solo se registra cuando se completa.
        </Callout>
      ) : null}

      <DataPanel
        filters={
          <AuditoriaFiltros
            filtros={filtros}
            usuarios={usuarios}
            rangoInvalido={rangoInvalido}
            onCambio={cambiarFiltros}
            className="border-0 bg-transparent p-0"
          />
        }
        footer={
          !rangoInvalido && !error && total > 0 ? (
            <Pagination
              total={total}
              limit={LIMITE_POR_PAGINA}
              offset={desplazamiento}
              onOffsetChange={setDesplazamiento}
              itemLabel="evento"
              className="w-full"
            />
          ) : null
        }
      >
        {rangoInvalido ? null : cargando ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" label="Cargando bitácora" />
          </div>
        ) : error ? (
          <div className="p-4">
            <Callout tone="danger" title="No se pudo cargar la bitácora" role="alert">
              <div className="flex flex-col items-start gap-3">
                <p>{error}</p>
                <Button variant="secondary" size="sm" onClick={() => void cargar()}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          </div>
        ) : eventos.length === 0 ? (
          <div className="p-4">
            <EmptyState
              as="h2"
              title="Sin eventos"
              description={
                Object.values(filtros).some((valor) => valor !== '')
                  ? 'Ajusta los filtros para consultar otro período o usuario.'
                  : 'Todavía no hay eventos registrados en la bitácora.'
              }
              action={
                Object.values(filtros).some((valor) => valor !== '') ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => cambiarFiltros(FILTROS_VACIOS)}
                  >
                    Limpiar filtros
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <AuditoriaTabla eventos={eventos} correos={correos} onVerDetalle={setDetalle} />
        )}
      </DataPanel>

      <p className="text-xs text-muted-foreground">
        La bitácora no se edita ni se borra desde la aplicación; cada consulta queda registrada.
      </p>

      <Dialog
        open={detalle !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setDetalle(null);
        }}
        side="right"
        title="Detalle del evento"
        {...(detalle ? { description: etiquetaEvento(detalle.accion).titulo } : {})}
      >
        {detalle ? <AuditoriaDetalle evento={detalle} correos={correos} /> : null}
      </Dialog>
    </section>
  );
}
