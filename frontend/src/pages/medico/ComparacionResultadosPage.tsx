import { useState } from 'react';
import { Button, Callout, EmptyState, PageHeader, Spinner } from '../../design-system';
import { ComparacionDetalle } from './comparacion/ComparacionDetalle';
import { ComparacionResumen } from './comparacion/ComparacionResumen';
import { ComparacionSelectorImagen } from './comparacion/ComparacionSelectorImagen';
import { filtrarGrupos, type FiltroVeredicto } from './comparacion/agrupacion';
import { LIMITE_COMPARACION, useComparacion } from './comparacion/useComparacion';

const ESPACIO = 'grid min-w-0 items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]'; // ui-excepcion: panel de 300 px exigido por la especificación

/**
 * Comparación de las salidas de distintas versiones de modelo sobre una misma ecografía.
 *
 * No existe un endpoint de comparación: la pantalla agrupa en el cliente la ventana reciente de
 * `GET /resultados`. La selección y el filtro son locales y no vuelven a consultar la API.
 */
export function ComparacionResultadosPage() {
  const { grupos, resumen, total, recibidas, cargando, error, recargar } = useComparacion();
  const [filtro, setFiltro] = useState<FiltroVeredicto>('todas');
  const [seleccionPrevia, setSeleccionPrevia] = useState<string | null>(null);
  const [avisoSeleccion, setAvisoSeleccion] = useState<string | null>(null);

  const visibles = filtrarGrupos(grupos, filtro);
  const primeraVisible = visibles[0]?.clave ?? null;
  const seleccionValida =
    seleccionPrevia && visibles.some((grupo) => grupo.clave === seleccionPrevia)
      ? seleccionPrevia
      : primeraVisible;
  const grupoSeleccionado = visibles.find((grupo) => grupo.clave === seleccionValida) ?? null;

  function cambiarFiltro(nuevo: FiltroVeredicto) {
    if (nuevo === filtro) return;
    const siguientes = filtrarGrupos(grupos, nuevo);
    const primera = siguientes[0];
    if (
      seleccionValida &&
      primera &&
      !siguientes.some((grupo) => grupo.clave === seleccionValida)
    ) {
      setAvisoSeleccion(
        `La imagen seleccionada no está en este filtro; se muestra la primera imagen disponible (${primera.imagenId}).`,
      );
    } else {
      setAvisoSeleccion(null);
    }
    setFiltro(nuevo);
  }

  function seleccionar(clave: string) {
    setSeleccionPrevia(clave);
    setAvisoSeleccion(null);
  }

  const truncado = total > LIMITE_COMPARACION;
  const notaAlcance = `Se recibieron ${recibidas} de ${total} inferencias guardadas; la ventana máxima es de ${LIMITE_COMPARACION}.${
    truncado
      ? ' Los resultados de una imagen pueden estar incompletos porque otras inferencias quedaron fuera de la ventana consultada.'
      : ''
  } Los contadores describen solo la ventana consultada y no son estadísticas institucionales.`;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Comparación de resultados"
        description="Contrasta las salidas de distintas versiones de modelos sobre una misma ecografía."
      />

      <Callout tone="warning">
        Esta comparación describe las salidas de los modelos y sus coincidencias. No indica qué
        resultado es correcto ni sustituye el juicio del médico.
      </Callout>

      {error ? (
        <Callout tone="danger" title="No se pudo cargar la comparación" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>{error}</p>
            <Button variant="outline" onClick={() => void recargar()}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : cargando ? (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" label="Cargando comparación" />
        </div>
      ) : grupos.length === 0 ? (
        <EmptyState
          as="h2"
          title="Sin resultados para comparar"
          description="Cuando una misma imagen tenga inferencias de dos o más versiones de modelo, aparecerá aquí."
        />
      ) : (
        <>
          <ComparacionResumen resumen={resumen} />

          <p className="rounded-card border border-border bg-surface-subtle p-3 text-small text-muted-foreground">
            {notaAlcance}
          </p>

          <div className={ESPACIO}>
            <ComparacionSelectorImagen
              grupos={visibles}
              filtro={filtro}
              onFiltro={cambiarFiltro}
              seleccion={seleccionValida}
              onSeleccionar={seleccionar}
              avisoSeleccion={avisoSeleccion}
            />
            <div className="min-w-0">
              {grupoSeleccionado ? (
                <ComparacionDetalle grupo={grupoSeleccionado} />
              ) : (
                <EmptyState
                  as="h2"
                  title="Sin imágenes en este filtro"
                  description="No hay imágenes que cumplan el criterio seleccionado."
                  action={
                    <Button variant="outline" onClick={() => cambiarFiltro('todas')}>
                      Ver todas
                    </Button>
                  }
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
