import { Copy } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Badge, Button } from '../../design-system';
import type { EventoAuditoria } from '../../api/auditoria';
import { fechaHora } from '../../lib/fecha';
import { actividadEvento } from './etiquetas-actividad';
import { nombreCampo, nombresCampos } from './etiquetas-detalle';
import { etiquetaEvento, etiquetaRecurso } from './etiquetas-evento';

export interface AuditoriaDetalleProps {
  evento: EventoAuditoria;
  correos: Map<string, string>;
}

/** Detalle del evento en secciones: qué pasó, sobre qué recurso y desde dónde. */
export function AuditoriaDetalle({ evento, correos }: AuditoriaDetalleProps) {
  const etiqueta = etiquetaEvento(evento.accion);
  const actividad = actividadEvento(evento.accion);
  const usuario = evento.usuario_id ? (correos.get(evento.usuario_id) ?? evento.usuario_id) : '—';
  const detalles = Object.entries(evento.detalles ?? {});

  return (
    <div className="space-y-5 text-sm">
      <Seccion titulo="Evento">
        <Campo nombre="Fecha y hora" valor={fechaHora(evento.ocurrido_en) ?? '—'} />
        <Campo nombre="Usuario" valor={usuario} />
        <Campo
          nombre="Código"
          valor={<code className="font-mono text-small">{etiqueta.codigo}</code>}
        />
        <Campo nombre="Módulo" valor={etiqueta.modulo ?? '—'} />
        <Campo
          nombre="Actividad"
          valor={<Badge tone={actividad.tono}>{actividad.etiqueta}</Badge>}
        />
      </Seccion>

      <Seccion titulo="Recurso afectado">
        <Campo nombre="Tipo" valor={etiquetaRecurso(evento.entidad)} />
        <Campo nombre="Nombre" valor={evento.entidad_etiqueta ?? 'Sin nombre'} />
        <Campo
          nombre="Identificador"
          valor={
            evento.entidad_id ? (
              <IdentificadorCopiable valor={evento.entidad_id} />
            ) : (
              'Sin identificador'
            )
          }
        />
      </Seccion>

      <Seccion titulo="Origen y equipo">
        <Campo
          nombre="IP de origen"
          valor={
            <span className="flex flex-col gap-1">
              <span className="font-mono text-small">{evento.direccion_ip ?? '—'}</span>
              {evento.direccion_ip ? (
                <span className="text-small text-muted-foreground">
                  Corresponde al cliente, no al proxy.
                </span>
              ) : null}
            </span>
          }
        />
        <Campo
          nombre="Agente de usuario"
          valor={<span className="break-words">{evento.user_agent ?? '—'}</span>}
        />
      </Seccion>

      {detalles.length > 0 ? (
        <Seccion titulo="Contexto técnico">
          {detalles.map(([clave, valor]) => (
            <Campo
              key={clave}
              nombre={nombreCampo(clave)}
              valor={
                clave === 'changed_fields' && typeof valor === 'string'
                  ? nombresCampos(valor)
                  : textoDetalle(valor)
              }
            />
          ))}
        </Seccion>
      ) : null}
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {titulo}
      </h3>
      <dl className="divide-y divide-border">{children}</dl>
    </section>
  );
}

function Campo({ nombre, valor }: { nombre: string; valor: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3">
      <dt className="text-muted-foreground sm:w-40 sm:shrink-0">{nombre}</dt>
      <dd className="min-w-0 break-words text-foreground">{valor}</dd>
    </div>
  );
}

function textoDetalle(valor: unknown): string {
  if (typeof valor === 'number') return valor.toLocaleString('es-EC');
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (valor === null || valor === undefined) return '—';
  return String(valor);
}

/** Identificador completo del recurso con acción de copia; el panel lo muestra entero. */
function IdentificadorCopiable({ valor }: { valor: string }) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
    window.setTimeout(() => setCopiado(false), 2500);
  };

  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      <code className="break-all font-mono text-small">{valor}</code>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        onClick={() => void copiar()}
        aria-label={`Copiar identificador ${valor}`}
      >
        <Copy aria-hidden="true" className="size-3.5" />
      </Button>
      <span role="status" className="sr-only">
        {copiado ? 'Identificador copiado.' : ''}
      </span>
    </span>
  );
}
