import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DataPanel } from '../../design-system';
import { Callout } from '../../design-system/components/molecules/Callout';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { Pagination } from '../../design-system/components/molecules/Pagination';
import { exportarBitacora, listarBitacora, type EventoAuditoria } from '../../api/auditoria';
import { listarUsuarios, type Usuario } from '../../api/usuarios';
import { AuditoriaCajon } from './AuditoriaCajon';
import { AuditoriaFiltros, FILTROS_VACIOS, type FiltrosAuditoria } from './AuditoriaFiltros';
import { AuditoriaResultados } from './AuditoriaResultados';
import {
  filtrosConsulta,
  filtrosDeUrl,
  limiteDeUrl,
  parametrosDeUrl,
  type LimitePagina,
} from './auditoriaFiltrosUrl';

export function AuditoriaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [usuariosConocidos, setUsuariosConocidos] = useState<Map<string, Usuario>>(() => new Map());
  const filtros = useMemo(() => filtrosDeUrl(searchParams), [searchParams]);
  const limite = limiteDeUrl(searchParams);
  const [pagina, setPagina] = useState({ consulta: '', offset: 0 });
  const consulta = searchParams.toString();
  const desplazamiento = pagina.consulta === consulta ? pagina.offset : 0;
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [total, setTotal] = useState(0);
  const [detalle, setDetalle] = useState<EventoAuditoria | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState(false);
  const generacionRef = useRef(0);
  const generacionUsuariosRef = useRef(0);
  const usuarioActualRef = useRef(filtros.usuario);

  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const hayFiltros = Object.values(filtros).some((valor) => valor !== '');

  useEffect(() => {
    usuarioActualRef.current = filtros.usuario;
  }, [filtros.usuario]);

  const cargarUsuarios = useCallback(async (q: string) => {
    const generacion = ++generacionUsuariosRef.current;
    const resultado = await listarUsuarios({ limite: 50, ...(q ? { q } : {}) });
    if (generacion !== generacionUsuariosRef.current || !resultado.ok) return;
    setUsuariosConocidos((previos) => {
      const siguientes = new Map(previos);
      for (const usuario of resultado.data.items) siguientes.set(usuario.id, usuario);
      return siguientes;
    });
    setUsuarios((previos) => {
      const seleccionado = previos.find((fila) => fila.id === usuarioActualRef.current);
      const items = resultado.data.items;
      return seleccionado && !items.some((fila) => fila.id === seleccionado.id)
        ? [seleccionado, ...items]
        : items;
    });
  }, []);

  useEffect(() => {
    void cargarUsuarios('');
    return () => {
      generacionUsuariosRef.current += 1;
    };
  }, [cargarUsuarios]);

  const buscarUsuarios = useCallback(
    (q: string) => {
      void cargarUsuarios(q);
    },
    [cargarUsuarios],
  );

  const cargar = useCallback(async () => {
    const generacion = ++generacionRef.current;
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
        limite,
        desplazamiento,
      });
      if (generacion !== generacionRef.current) return;
      setEventos(datos.items);
      setTotal(datos.total);
    } catch {
      if (generacion !== generacionRef.current) return;
      setError('Revisa la conexión y vuelve a intentarlo.');
      setEventos([]);
      setTotal(0);
    } finally {
      if (generacion === generacionRef.current) setCargando(false);
    }
  }, [filtros, limite, desplazamiento, rangoInvalido]);

  useEffect(() => {
    setDetalle(null);
    void cargar();
    return () => {
      generacionRef.current += 1;
    };
  }, [cargar]);

  const cambiarFiltros = useCallback(
    (siguientes: FiltrosAuditoria) => {
      setPagina({ consulta: '', offset: 0 });
      setDetalle(null);
      setSearchParams(parametrosDeUrl(siguientes, limite), { replace: true });
    },
    [limite, setSearchParams],
  );

  const cambiarLimite = useCallback(
    (siguiente: LimitePagina) => {
      setPagina({ consulta: '', offset: 0 });
      setDetalle(null);
      setSearchParams(parametrosDeUrl(filtros, siguiente), { replace: true });
    },
    [filtros, setSearchParams],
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

  return (
    <section className="space-y-6">
      <PageHeader title="Auditoría" description="Bitácora institucional de solo lectura." />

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
            limite={limite}
            rangoInvalido={rangoInvalido}
            onCambio={cambiarFiltros}
            onLimite={cambiarLimite}
            onBuscarUsuarios={buscarUsuarios}
            onExportar={() => void exportar()}
            exportando={exportando}
            className="border-0 bg-transparent p-0"
          />
        }
        footer={
          !rangoInvalido && !error && total > 0 ? (
            <Pagination
              total={total}
              limit={limite}
              offset={desplazamiento}
              onOffsetChange={(siguiente) => {
                setPagina({ consulta, offset: siguiente });
                setDetalle(null);
              }}
              itemLabel="evento"
              className="w-full"
            />
          ) : null
        }
      >
        <AuditoriaResultados
          rangoInvalido={rangoInvalido}
          cargando={cargando}
          error={error}
          eventos={eventos}
          hayFiltros={hayFiltros}
          usuarios={usuariosConocidos}
          onReintentar={() => void cargar()}
          onLimpiarFiltros={() => cambiarFiltros(FILTROS_VACIOS)}
          onVerDetalle={setDetalle}
        />
      </DataPanel>

      <AuditoriaCajon
        detalle={detalle}
        eventos={eventos}
        usuarios={usuariosConocidos}
        onCerrar={() => setDetalle(null)}
        onCambiarEvento={setDetalle}
      />
    </section>
  );
}
