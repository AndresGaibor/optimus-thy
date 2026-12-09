import { useEffect, useState } from 'react';
import { FILTROS_METRICAS_VACIOS, type FiltrosMetricas as Filtros } from './metricas/compartidos';
import { MetricasEncabezado } from './metricas/MetricasEncabezado';
import { MetricasPanel } from './metricas/MetricasPanel';
import { useMetricas } from './metricas/useMetricas';

function filtrosDesdeUrl(): Filtros {
  const parametros = new URLSearchParams(window.location.search);
  return { ...FILTROS_METRICAS_VACIOS, cohorte_id: parametros.get('cohorte_id') ?? '' };
}

function escribirCohorteEnUrl(cohorteId: string, nombre: string): void {
  const parametros = new URLSearchParams(window.location.search);
  if (cohorteId) {
    parametros.set('cohorte_id', cohorteId);
    if (nombre) parametros.set('cohorte_nombre', nombre);
    else parametros.delete('cohorte_nombre');
  } else {
    parametros.delete('cohorte_id');
    parametros.delete('cohorte_nombre');
  }
  const consulta = parametros.toString();
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${consulta ? `?${consulta}` : ''}${window.location.hash}`,
  );
}

/** Métricas de investigación agrupadas en comparación, detalle y metodología. */
export function MetricasPage() {
  const [filtros, setFiltros] = useState<Filtros>(filtrosDesdeUrl);
  const [nombreCohorte, setNombreCohorte] = useState(
    () => new URLSearchParams(window.location.search).get('cohorte_nombre') ?? '',
  );
  const [seleccionadoId, setSeleccionadoId] = useState('');
  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const metricas = useMetricas(filtros, rangoInvalido);

  useEffect(() => {
    if (metricas.items.length === 0) {
      if (seleccionadoId) setSeleccionadoId('');
      return;
    }
    if (!metricas.items.some((fila) => fila.modelo.id === seleccionadoId)) {
      setSeleccionadoId(metricas.items[0]?.modelo.id ?? '');
    }
  }, [metricas.items, seleccionadoId]);

  const detalle =
    metricas.items.find((fila) => fila.modelo.id === seleccionadoId) ?? metricas.items[0] ?? null;

  function actualizarFiltros(nuevos: Filtros) {
    setFiltros(nuevos);
    if (nuevos.cohorte_id !== filtros.cohorte_id) {
      escribirCohorteEnUrl(nuevos.cohorte_id, nuevos.cohorte_id ? nombreCohorte : '');
    }
  }

  function quitarCohorte() {
    setNombreCohorte('');
    actualizarFiltros({ ...filtros, cohorte_id: '' });
  }

  return (
    <section className="space-y-4">
      <MetricasEncabezado
        filtros={filtros}
        nombreCohorte={nombreCohorte}
        modelos={metricas.modelos}
        rangoInvalido={rangoInvalido}
        error={metricas.error}
        onCambio={actualizarFiltros}
        onQuitarCohorte={quitarCohorte}
        onReintentar={metricas.recargar}
      />
      <MetricasPanel
        items={metricas.items}
        modelos={metricas.modelos}
        detalle={detalle}
        cargando={metricas.cargando}
        error={metricas.error}
        rangoInvalido={rangoInvalido}
        onSeleccionar={setSeleccionadoId}
      />
    </section>
  );
}
