import type { EventoAuditoria } from '../../api/auditoria';
import type { Usuario } from '../../api/usuarios';
import { Button } from '../../design-system';
import { Dialog } from '../../design-system/components/organisms/Dialog';
import { AuditoriaDetalle } from './AuditoriaDetalle';
import { etiquetaEvento } from './etiquetas-evento';

export interface AuditoriaCajonProps {
  detalle: EventoAuditoria | null;
  eventos: EventoAuditoria[];
  usuarios: Map<string, Usuario>;
  onCerrar: () => void;
  onCambiarEvento: (evento: EventoAuditoria) => void;
}

/** Cajón lateral con el resumen del evento y la navegación por la página filtrada. */
export function AuditoriaCajon({
  detalle,
  eventos,
  usuarios,
  onCerrar,
  onCambiarEvento,
}: AuditoriaCajonProps) {
  const indice = detalle ? eventos.findIndex((evento) => evento.id === detalle.id) : -1;
  const anterior = indice > 0 ? eventos[indice - 1] : undefined;
  const siguiente = indice >= 0 && indice < eventos.length - 1 ? eventos[indice + 1] : undefined;

  return (
    <Dialog
      open={detalle !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      side="right"
      title={detalle ? etiquetaEvento(detalle.accion).titulo : 'Evento de auditoría'}
      description="Evento de la bitácora de solo lectura."
      footer={
        detalle && indice >= 0 ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-small text-muted-foreground">
              Evento {indice + 1} de {eventos.length} en esta página
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!anterior}
                onClick={() => {
                  if (anterior) onCambiarEvento(anterior);
                }}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!siguiente}
                onClick={() => {
                  if (siguiente) onCambiarEvento(siguiente);
                }}
              >
                Siguiente
              </Button>
            </div>
          </div>
        ) : null
      }
    >
      {detalle ? <AuditoriaDetalle key={detalle.id} evento={detalle} usuarios={usuarios} /> : null}
    </Dialog>
  );
}
