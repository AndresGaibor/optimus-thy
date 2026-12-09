import type { EventoAuditoria } from '../../api/auditoria';
import { Campo, IdentificadorCopiable, NoRegistrado, Seccion } from './AuditoriaDetalleCampos';
import { nombreCampo, nombresCampos } from './etiquetas-detalle';

/** Datos técnicos del evento, plegados para no competir con el resumen. */
export function AuditoriaDetalleTecnico({ evento }: { evento: EventoAuditoria }) {
  const hayVersion = Boolean(evento.detalles?.ficha_version_id);
  const recursoSinRegistro =
    ['SYSTEM', 'AUTH'].includes(evento.entidad) && !evento.entidad_id && !evento.entidad_etiqueta;
  const metadatos = Object.entries(evento.detalles ?? {}).filter(
    ([clave]) =>
      clave !== 'resource_ids' &&
      clave !== 'resource_count' &&
      !(hayVersion && clave === 'changed_fields'),
  );

  return (
    <details // ui-excepcion: divulgación nativa exigida para los detalles técnicos
      className="rounded-card border border-border bg-surface"
    >
      <summary // ui-excepcion: resumen nativo de la divulgación
        className="cursor-pointer px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Detalles técnicos
      </summary>
      <div className="space-y-3 border-t border-border px-3 pt-1 pb-3">
        <Seccion titulo="Identificadores">
          <Campo
            nombre="Código de evento"
            valor={<code className="break-all font-mono text-small">{evento.accion}</code>}
          />
          <Campo
            nombre="ID del evento"
            valor={<IdentificadorCopiable valor={String(evento.id)} />}
          />
          <Campo
            nombre="ID del recurso"
            valor={
              evento.entidad_id ? (
                <IdentificadorCopiable valor={evento.entidad_id} />
              ) : recursoSinRegistro ? (
                <span className="text-muted-foreground">No aplica para este tipo de evento</span>
              ) : (
                <NoRegistrado contexto="El evento no guardó un identificador de recurso." />
              )
            }
          />
        </Seccion>

        <Seccion titulo="Origen">
          <Campo
            nombre="Dirección IP"
            valor={
              evento.direccion_ip ? (
                <span className="flex flex-col gap-0.5">
                  <span className="font-mono text-small">{evento.direccion_ip}</span>
                  <span className="text-small text-muted-foreground">
                    Dirección registrada por el servidor.
                  </span>
                </span>
              ) : (
                <NoRegistrado contexto="El evento no guardó una dirección IP." />
              )
            }
          />
          <Campo
            nombre="Agente de usuario"
            valor={
              evento.user_agent ? (
                <code className="break-all font-mono text-small">{evento.user_agent}</code>
              ) : (
                <NoRegistrado contexto="El evento no guardó el agente de usuario." />
              )
            }
          />
        </Seccion>

        {metadatos.length > 0 ? (
          <Seccion titulo="Metadatos registrados">
            {metadatos.map(([clave, valor]) => (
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

        <p className="text-small text-muted-foreground">
          La bitácora es de solo lectura: este registro no se modifica ni se elimina.
        </p>
      </div>
    </details>
  );
}

/** Texto legible de un metadato, también cuando es una lista u objeto anidado. */
function textoDetalle(valor: unknown): string {
  if (valor === null || valor === undefined) return 'No registrado';
  if (typeof valor === 'string') return valor === '' ? '—' : valor;
  if (typeof valor === 'number') return valor.toLocaleString('es-EC');
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (Array.isArray(valor)) {
    return valor.length > 0 ? valor.map(textoDetalle).join(', ') : 'Lista vacía';
  }
  if (typeof valor === 'object') {
    const entradas = Object.entries(valor as Record<string, unknown>);
    return entradas.length > 0
      ? entradas
          .map(([clave, anidado]) => `${nombreCampo(clave)}: ${textoDetalle(anidado)}`)
          .join(' · ')
      : 'Objeto vacío';
  }
  return String(valor);
}
