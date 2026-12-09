import { useEffect, useState } from 'react';
import { Badge } from '../../design-system';
import { obtenerCambioFicha, type CambioFicha, type EventoAuditoria } from '../../api/auditoria';
import type { Usuario } from '../../api/usuarios';
import { fechaHora } from '../../lib/fecha';
import { actividadEvento, etiquetaCantidadRecursos } from './etiquetas-actividad';
import { Campo, IdentificadorCopiable, NoRegistrado, Seccion } from './AuditoriaDetalleCampos';
import { AuditoriaDetalleTecnico } from './AuditoriaDetalleTecnico';
import { nombreCampo, resumenAgente } from './etiquetas-detalle';
import { etiquetaRecurso } from './etiquetas-evento';
import { obtenerEtiquetaRol } from './etiquetas-rol';

export interface AuditoriaDetalleProps {
  evento: EventoAuditoria;
  usuarios: Map<string, Usuario>;
}

/** Resumen legible del evento; el dato técnico queda en «Detalles técnicos». */
export function AuditoriaDetalle({ evento, usuarios }: AuditoriaDetalleProps) {
  const actividad = actividadEvento(evento.accion);
  const usuario = evento.usuario_id ? usuarios.get(evento.usuario_id) : undefined;
  const roles = [...new Set(usuario?.roles ?? [])].map(obtenerEtiquetaRol);
  const rolRegistrado = evento.detalles?.role_code;
  const rolHistorico =
    typeof rolRegistrado === 'string' && rolRegistrado.trim()
      ? obtenerEtiquetaRol(rolRegistrado)
      : null;
  const recursos = evento.recursos ?? [];
  const recursosAdicionales = recursos.filter((recurso) => recurso.id !== evento.entidad_id);
  const cantidadRecursos =
    typeof evento.detalles?.resource_count === 'number'
      ? evento.detalles.resource_count
      : recursos.length > 0
        ? recursos.length
        : null;
  const recursoSinRegistro =
    ['SYSTEM', 'AUTH'].includes(evento.entidad) && !evento.entidad_id && !evento.entidad_etiqueta;
  const hayVersion = Boolean(evento.detalles?.ficha_version_id);
  const [cambio, setCambio] = useState<CambioFicha | null>(null);
  const [estadoCambio, setEstadoCambio] = useState<'inactivo' | 'cargando' | 'listo' | 'error'>(
    'inactivo',
  );

  useEffect(() => {
    setCambio(null);
    if (!hayVersion) {
      setEstadoCambio('inactivo');
      return;
    }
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
      <Badge tone={actividad.tono}>{actividad.etiqueta}</Badge>

      <Seccion titulo="Resumen">
        <Campo nombre="Fecha y hora" valor={fechaHora(evento.ocurrido_en) ?? 'No registrado'} />
        <Campo
          nombre="Usuario"
          valor={
            evento.usuario_id ? (
              usuario ? (
                <span className="break-all">{usuario.correo}</span>
              ) : (
                <span className="break-all font-mono text-small">{evento.usuario_id}</span>
              )
            ) : (
              <NoRegistrado contexto="El evento no tiene un usuario asociado." />
            )
          }
        />
        <Campo nombre="Rol registrado en el evento" valor={rolHistorico ?? 'No registrado'} />
        {rolHistorico === null && roles.length > 0 ? (
          <Campo nombre="Roles actuales de la cuenta" valor={roles.join(', ')} />
        ) : null}
        {evento.user_agent ? (
          <Campo
            nombre="Navegador y sistema"
            valor={
              <span className="flex flex-col gap-0.5">
                <span>{resumenAgente(evento.user_agent)}</span>
                <span className="text-small text-muted-foreground">
                  Según el agente de usuario; no identifica el dispositivo.
                </span>
              </span>
            }
          />
        ) : null}
      </Seccion>

      <Seccion titulo="Recurso afectado">
        <Campo nombre="Tipo" valor={etiquetaRecurso(evento.entidad)} />
        {evento.entidad_etiqueta ? <Campo nombre="Nombre" valor={evento.entidad_etiqueta} /> : null}
        {evento.entidad_id ? (
          <Campo
            nombre="Identificador"
            valor={<IdentificadorCopiable valor={evento.entidad_id} />}
          />
        ) : null}
        {!evento.entidad_id && !recursoSinRegistro ? (
          <Campo
            nombre="Identificador"
            valor={
              <NoRegistrado contexto="El evento no guardó un identificador para este recurso." />
            }
          />
        ) : null}
      </Seccion>

      {cantidadRecursos !== null || recursosAdicionales.length > 0 ? (
        <Seccion titulo="Actividad registrada">
          {cantidadRecursos !== null ? (
            <Campo
              nombre={etiquetaCantidadRecursos(evento.accion)}
              valor={cantidadRecursos.toLocaleString('es-EC')}
            />
          ) : null}
          {recursosAdicionales.length > 0 ? (
            <Campo
              nombre="Recursos"
              valor={
                <ul className="space-y-2">
                  {recursosAdicionales.map((recurso) => (
                    <li key={recurso.id} className="flex flex-col gap-0.5">
                      <span>
                        {recurso.etiqueta ?? (
                          <span className="text-muted-foreground">Etiqueta no registrada</span>
                        )}
                      </span>
                      <span className="text-small text-muted-foreground">
                        {etiquetaRecurso(recurso.tipo)} ·{' '}
                        <span className="break-all font-mono">{recurso.id}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              }
            />
          ) : null}
        </Seccion>
      ) : null}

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

      <AuditoriaDetalleTecnico evento={evento} />
    </div>
  );
}
