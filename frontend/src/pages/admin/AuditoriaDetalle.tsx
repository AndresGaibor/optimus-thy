import { useEffect, useState } from 'react';
import { Badge } from '../../design-system';
import { obtenerCambioFicha, type CambioFicha, type EventoAuditoria } from '../../api/auditoria';
import { fechaHora } from '../../lib/fecha';
import { actividadEvento } from './etiquetas-actividad';
import { Campo, IdentificadorCopiable, Seccion } from './AuditoriaDetalleCampos';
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
  const recursos = evento.recursos ?? [];
  const detalles = Object.entries(evento.detalles ?? {}).filter(
    ([clave]) => clave !== 'resource_ids',
  );
  const hayVersion = Boolean(evento.detalles?.ficha_version_id);
  const [cambio, setCambio] = useState<CambioFicha | null>(null);
  const [estadoCambio, setEstadoCambio] = useState<'inactivo' | 'cargando' | 'listo' | 'error'>(
    'inactivo',
  );

  useEffect(() => {
    if (!hayVersion) return;
    let cancelado = false;
    setEstadoCambio('cargando');
    obtenerCambioFicha(evento.id)
      .then((datos) => {
        if (cancelado) return;
        setCambio(datos);
        setEstadoCambio('listo');
      })
      .catch(() => {
        if (!cancelado) setEstadoCambio('error');
      });
    return () => {
      cancelado = true;
    };
  }, [evento.id, hayVersion]);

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
        {recursos.length > 0 ? (
          <Campo
            nombre={`Recursos (${recursos.length})`}
            valor={
              <ul className="space-y-2">
                {recursos.map((recurso) => (
                  <li key={recurso.id} className="flex flex-col gap-1">
                    <span>{recurso.etiqueta ?? recurso.id}</span>
                    <span className="text-small text-muted-foreground">
                      {etiquetaRecurso(recurso.tipo)} ·{' '}
                      <span className="font-mono">{recurso.id}</span>
                    </span>
                  </li>
                ))}
              </ul>
            }
          />
        ) : null}
      </Seccion>

      {hayVersion ? (
        <Seccion titulo="Cambios de la ficha">
          {estadoCambio === 'cargando' ? (
            <div className="py-2 text-muted-foreground">Cargando el antes y el después…</div>
          ) : null}
          {estadoCambio === 'error' ? (
            <div className="py-2 text-muted-foreground">
              El detalle clínico solo está disponible para roles con acceso a la ficha.
            </div>
          ) : null}
          {cambio ? (
            <>
              <Campo nombre="Versión" valor={String(cambio.version)} />
              {cambio.campos.map((campo) => (
                <Campo
                  key={campo.campo}
                  nombre={nombreCampo(campo.campo)}
                  valor={
                    <span className="flex flex-col gap-1">
                      <span>
                        <span className="text-muted-foreground">Antes:</span> {campo.antes ?? '—'}
                      </span>
                      <span>
                        <span className="text-muted-foreground">Después:</span>{' '}
                        {campo.despues ?? '—'}
                      </span>
                    </span>
                  }
                />
              ))}
              {cambio.campos.length === 0 ? (
                <div className="py-2 text-muted-foreground">Sin diferencias registradas.</div>
              ) : null}
            </>
          ) : null}
        </Seccion>
      ) : null}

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

function textoDetalle(valor: unknown): string {
  if (typeof valor === 'number') return valor.toLocaleString('es-EC');
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (valor === null || valor === undefined) return '—';
  return String(valor);
}
