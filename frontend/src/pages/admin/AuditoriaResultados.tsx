import type { EventoAuditoria } from '../../api/auditoria';
import type { Usuario } from '../../api/usuarios';
import { Button } from '../../design-system';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { AuditoriaTabla } from './AuditoriaTabla';

export interface AuditoriaResultadosProps {
  rangoInvalido: boolean;
  cargando: boolean;
  error: string | null;
  eventos: EventoAuditoria[];
  hayFiltros: boolean;
  usuarios: Map<string, Usuario>;
  onReintentar: () => void;
  onLimpiarFiltros: () => void;
  onVerDetalle: (evento: EventoAuditoria) => void;
}

/** Estado del listado: carga, error, vacío con o sin filtros, o tabla. */
export function AuditoriaResultados({
  rangoInvalido,
  cargando,
  error,
  eventos,
  hayFiltros,
  usuarios,
  onReintentar,
  onLimpiarFiltros,
  onVerDetalle,
}: AuditoriaResultadosProps) {
  if (rangoInvalido) return null;

  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" label="Cargando bitácora" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <Callout tone="danger" title="No se pudo cargar la bitácora" role="alert">
          <div className="flex flex-col items-start gap-3">
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      </div>
    );
  }

  if (eventos.length === 0) {
    return (
      <div className="p-4">
        {hayFiltros ? (
          <EmptyState
            as="h2"
            title="Sin coincidencias"
            description="Ningún evento coincide con los filtros aplicados. Ajusta el período o el usuario."
            action={
              <Button variant="secondary" size="sm" onClick={onLimpiarFiltros}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <EmptyState
            as="h2"
            title="Sin eventos"
            description="Todavía no hay eventos registrados en la bitácora."
          />
        )}
      </div>
    );
  }

  return <AuditoriaTabla eventos={eventos} usuarios={usuarios} onVerDetalle={onVerDetalle} />;
}
