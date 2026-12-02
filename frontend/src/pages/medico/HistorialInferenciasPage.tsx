import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Button,
  Callout,
  DataPanel,
  EmptyState,
  PageHeader,
  Pagination,
  Spinner,
} from '../../design-system';
import { FiltrosHistorial } from './historial/FiltrosHistorial';
import { TablaHistorial } from './historial/TablaHistorial';
import { LIMITE_POR_PAGINA } from './historial/compartidos';
import { useHistorial } from './historial/useHistorial';

const ERROR_RANGO = 'La fecha «Desde» no puede ser posterior a la fecha «Hasta».';

interface HistorialInferenciasPageProps {
  /** Fuerza el historial de un caso; si se omite, se toma `casoId` de la ruta. */
  casoId?: string;
}

/**
 * Historial de inferencias en una sola superficie de datos.
 *
 * ## Cuándo usarlo
 * En `/medico/historial` y en `/medico/casos/:casoId/historial` para consultar inferencias.
 * ## Cuándo no usarlo
 * No sustituye a la comparación entre modelos ni al detalle o la conclusión de una inferencia.
 * ## Anatomía
 * Encabezado con título y descripción, panel con filtros institucionales, tabla, paginación y
 * estados de carga, error y vacío; la variante por caso añade «Volver al caso» y oculta filtros.
 * ## Accesibilidad
 * El título `h1` nombra la página; el rango inválido se anuncia junto a las fechas y el error de
 * consulta conserva «Reintentar». La carga usa un estado anunciado y el vacío no aparece si falló.
 * ## Responsive
 * El panel ocupa el ancho disponible; los filtros se apilan a 360 px y la tabla desplaza en
 * horizontal sin desbordar la página a ningún ancho.
 */
export function HistorialInferenciasPage({ casoId: casoIdProp }: HistorialInferenciasPageProps) {
  const { casoId: casoIdRuta } = useParams<{ casoId?: string }>();
  const casoId = casoIdProp ?? (casoIdRuta === '' ? undefined : casoIdRuta);
  const enCaso = Boolean(casoId);

  const [pacienteId, setPacienteId] = useState('');
  const [pacienteCodigo, setPacienteCodigo] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [clase, setClase] = useState('');
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [contexto, setContexto] = useState(casoId);

  if (contexto !== casoId) {
    setContexto(casoId);
    setDesplazamiento(0);
  }

  const rangoInvalido = desde !== '' && hasta !== '' && desde > hasta;

  const { filas, total, cargando, error, recargar } = useHistorial({
    ...(casoId ? { casoId } : {}),
    paciente: pacienteId,
    desde,
    hasta,
    clase,
    desplazamiento,
    rangoValido: !rangoInvalido,
  });

  const cambiarFiltro = useCallback((actualizar: () => void) => {
    actualizar();
    setDesplazamiento(0);
  }, []);

  const limpiarFiltros = useCallback(() => {
    setPacienteId('');
    setPacienteCodigo('');
    setDesde('');
    setHasta('');
    setClase('');
    setDesplazamiento(0);
  }, []);

  const paginaVisible = !cargando && error === null && !rangoInvalido && total > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Historial de inferencias"
        description={
          enCaso
            ? 'Consulta las inferencias registradas para este caso clínico.'
            : 'Consulta el registro de inferencias y las versiones de modelos utilizadas.'
        }
        actions={
          enCaso ? (
            <Button asChild variant="secondary">
              <Link to={`/medico/casos/${encodeURIComponent(casoId ?? '')}`}>Volver al caso</Link>
            </Button>
          ) : undefined
        }
      />

      <DataPanel
        {...(enCaso
          ? {}
          : {
              filters: (
                <FiltrosHistorial
                  pacienteId={pacienteId}
                  pacienteCodigo={pacienteCodigo}
                  desde={desde}
                  hasta={hasta}
                  clase={clase}
                  errorRango={rangoInvalido ? ERROR_RANGO : null}
                  onPaciente={(id, codigo) =>
                    cambiarFiltro(() => {
                      setPacienteId(id);
                      setPacienteCodigo(codigo);
                    })
                  }
                  onQuitarPaciente={() =>
                    cambiarFiltro(() => {
                      setPacienteId('');
                      setPacienteCodigo('');
                    })
                  }
                  onDesde={(valor) => cambiarFiltro(() => setDesde(valor))}
                  onHasta={(valor) => cambiarFiltro(() => setHasta(valor))}
                  onClase={(valor) => cambiarFiltro(() => setClase(valor))}
                  onLimpiar={limpiarFiltros}
                />
              ),
            })}
        footer={
          paginaVisible ? (
            <Pagination
              total={total}
              limit={LIMITE_POR_PAGINA}
              offset={desplazamiento}
              onOffsetChange={setDesplazamiento}
              itemLabel="inferencia"
            />
          ) : undefined
        }
      >
        {cargando ? (
          <div className="flex justify-center p-10">
            <Spinner size="lg" label="Cargando historial de inferencias" />
          </div>
        ) : error ? (
          <div className="p-4">
            <Callout tone="danger" title="No se pudieron cargar las inferencias" role="alert">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{error}</span>
                <Button variant="secondary" size="sm" onClick={recargar}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          </div>
        ) : rangoInvalido ? (
          <p className="p-6 text-sm text-muted-foreground">
            Corrige el rango de fechas para consultar el historial.
          </p>
        ) : filas.length === 0 ? (
          <div className="p-4">
            <EmptyState
              as="h2"
              title="Sin inferencias"
              description={
                enCaso
                  ? 'Este caso aún no tiene inferencias. Analiza una ecografía para generar la primera.'
                  : 'Ajusta los filtros o analiza una ecografía para generar inferencias.'
              }
            />
          </div>
        ) : (
          <TablaHistorial filas={filas} modo={enCaso ? 'caso' : 'institucional'} />
        )}
      </DataPanel>
    </div>
  );
}
