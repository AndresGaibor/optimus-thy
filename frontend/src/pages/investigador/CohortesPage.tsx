import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../design-system/components/atoms/Button';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { SearchInput } from '../../design-system/components/molecules/SearchInput';
import { DataPanel } from '../../design-system/components/organisms/DataPanel';
import {
  borrarCohorte,
  crearCohorte,
  listarCohortes,
  type CohorteInvestigacion,
  type FiltrosCohorte,
} from '../../api/cohortes';
import { DialogoBorrarCohorte } from './cohortes/DialogoBorrarCohorte';
import { DialogoNuevaCohorte } from './cohortes/DialogoNuevaCohorte';
import { TablaCohortes } from './cohortes/TablaCohortes';
import { textoBuscable } from './cohortes/compartidos';
import { formatearNumero } from './formato';

/** Cohortes guardadas: criterios reutilizables, tamaño y salto directo a métricas. */
export function CohortesPage() {
  const [items, setItems] = useState<CohorteInvestigacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [nuevaAbierta, setNuevaAbierta] = useState(false);
  const [aBorrar, setABorrar] = useState<CohorteInvestigacion | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const resultado = await listarCohortes();
    if (resultado.ok) {
      setItems(resultado.data.items);
      setError(null);
    } else {
      setItems([]);
      setError(resultado.error);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar, intento]);

  const filtradas = useMemo(() => {
    const consulta = busqueda.trim().toLocaleLowerCase('es');
    if (!consulta) return items;
    return items.filter((item) => textoBuscable(item.nombre, item.filtros).includes(consulta));
  }, [items, busqueda]);

  async function crear(nombre: string, filtros: FiltrosCohorte): Promise<string | null> {
    const resultado = await crearCohorte(nombre, filtros);
    if (!resultado.ok) return resultado.error;
    setItems((actuales) => [resultado.data, ...actuales]);
    setNuevaAbierta(false);
    setAviso(`Cohorte «${resultado.data.nombre}» creada.`);
    return null;
  }

  function pedirBorrado(cohorte: CohorteInvestigacion) {
    setErrorBorrado(null);
    setABorrar(cohorte);
  }

  async function confirmarBorrado() {
    if (!aBorrar) return;
    setBorrando(true);
    const resultado = await borrarCohorte(aBorrar.id);
    setBorrando(false);
    if (!resultado.ok) {
      setErrorBorrado(resultado.error);
      return;
    }
    setItems((actuales) => actuales.filter((item) => item.id !== aBorrar.id));
    setAviso(`Cohorte «${aBorrar.nombre}» borrada.`);
    setABorrar(null);
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Cohortes de investigación"
        description="Guarda criterios clínicos y abre las métricas agregadas con esa cohorte ya aplicada."
        actions={
          <Button onClick={() => setNuevaAbierta(true)}>
            <Plus aria-hidden="true" />
            Nueva cohorte
          </Button>
        }
      />

      {aviso ? (
        <Callout tone="success" role="status" title="Listo">
          {aviso}
        </Callout>
      ) : null}

      {error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar las cohortes">
          {error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => setIntento((valor) => valor + 1)}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      <DataPanel
        filters={
          items.length > 0 ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full sm:max-w-md">
                <SearchInput
                  label="Buscar cohortes"
                  placeholder="Nombre o criterio clínico"
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                  onClear={() => setBusqueda('')}
                />
              </div>
              <p role="status" className="text-sm text-muted-foreground">
                {formatearNumero(filtradas.length)} de {formatearNumero(items.length)}{' '}
                {items.length === 1 ? 'cohorte' : 'cohortes'}
              </p>
            </div>
          ) : undefined
        }
      >
        {cargando ? (
          <div className="flex justify-center p-10">
            <Spinner size="lg" label="Cargando cohortes" />
          </div>
        ) : !error && items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Sin cohortes"
              description="Crea una cohorte para reutilizar sus criterios en las métricas de investigación."
              action={<Button onClick={() => setNuevaAbierta(true)}>Nueva cohorte</Button>}
            />
          </div>
        ) : !error && filtradas.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Sin coincidencias"
              description="Ningún nombre o criterio coincide con la búsqueda."
              action={
                <Button variant="secondary" onClick={() => setBusqueda('')}>
                  Limpiar búsqueda
                </Button>
              }
            />
          </div>
        ) : !error ? (
          <TablaCohortes cohortes={filtradas} onBorrar={pedirBorrado} />
        ) : null}
      </DataPanel>

      <p className="text-xs text-muted-foreground">
        Solo se muestran agregados autorizados para tu institución. El tamaño es el total de casos
        que cumplen los criterios; la bitácora registra cada consulta.
      </p>

      <DialogoNuevaCohorte
        abierto={nuevaAbierta}
        onAbiertoChange={setNuevaAbierta}
        onCrear={crear}
      />
      <DialogoBorrarCohorte
        cohorte={aBorrar}
        borrando={borrando}
        error={errorBorrado}
        onCerrar={() => {
          if (!borrando) setABorrar(null);
        }}
        onConfirmar={() => void confirmarBorrado()}
      />
    </section>
  );
}
