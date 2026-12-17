import type { ReactNode } from 'react';
import type { ErrorAppDetalle } from '../../api/observabilidad';
import { Badge, Button, Callout, Spinner } from '../../design-system';
import { fechaHora } from '../../lib/fecha';

export interface ErroresAppDetalleProps {
  detalle: ErrorAppDetalle | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

function Campo({ nombre, valor }: { nombre: string; valor: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-small font-semibold text-muted-foreground">{nombre}</dt>
      <dd className="break-words text-foreground">{valor}</dd>
    </div>
  );
}

/** Cuerpo del detalle lateral: resumen, contexto técnico, traza y ocurrencias recientes. */
export function ErroresAppDetalle({
  detalle,
  cargando,
  error,
  onReintentar,
}: ErroresAppDetalleProps) {
  if (cargando) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" label="Cargando detalle del error" />
      </div>
    );
  }
  if (error) {
    return (
      <Callout tone="danger" title="No se pudo cargar el detalle" role="alert">
        <div className="flex flex-col items-start gap-3">
          <p>{error}</p>
          <Button variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </Button>
        </div>
      </Callout>
    );
  }
  if (!detalle) return null;

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={detalle.origen === 'backend' ? 'info' : 'neutral'}>
          {detalle.origen === 'backend' ? 'Backend' : 'Frontend'}
        </Badge>
        <Badge tone={detalle.severidad === 'warning' ? 'warning' : 'danger'}>
          {detalle.severidad === 'warning' ? 'Aviso' : 'Error'}
        </Badge>
        <Badge tone={detalle.resuelto ? 'success' : 'warning'}>
          {detalle.resuelto ? 'Resuelto' : 'Pendiente'}
        </Badge>
        <span className="text-small text-muted-foreground">
          {detalle.ocurrencias} {detalle.ocurrencias === 1 ? 'ocurrencia' : 'ocurrencias'}
        </span>
      </div>

      <div className="rounded-card border border-border bg-surface-subtle p-3">
        <p className="text-small font-semibold uppercase tracking-wide text-muted-foreground">
          Mensaje
        </p>
        <p className="mt-1 break-words font-mono text-sm text-foreground">{detalle.mensaje}</p>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo nombre="Ruta" valor={detalle.ruta ?? '—'} />
        <Campo nombre="Tipo" valor={detalle.tipo ?? '—'} />
        <Campo nombre="Componente" valor={detalle.componente ?? '—'} />
        <Campo
          nombre="Código HTTP"
          valor={detalle.codigo_http ? `HTTP ${detalle.codigo_http}` : '—'}
        />
        <Campo nombre="Código de error" valor={detalle.codigo_error ?? '—'} />
        <Campo nombre="Versión" valor={detalle.version_app ?? '—'} />
        <Campo nombre="Primera vez" valor={fechaHora(detalle.primera_en) ?? '—'} />
        <Campo nombre="Última vez" valor={fechaHora(detalle.ultima_en) ?? '—'} />
        {detalle.metodo ? <Campo nombre="Método" valor={detalle.metodo} /> : null}
        {detalle.request_id ? (
          <Campo
            nombre="Request ID"
            valor={<code className="break-all font-mono text-xs">{detalle.request_id}</code>}
          />
        ) : null}
        {detalle.usuario_nombre || detalle.usuario_id ? (
          <Campo
            nombre="Usuario"
            valor={
              <span className="flex flex-col gap-0.5">
                {detalle.usuario_nombre ? (
                  <span className="break-words">{detalle.usuario_nombre}</span>
                ) : null}
                {detalle.usuario_id ? (
                  <code className="break-all font-mono text-xs">{detalle.usuario_id}</code>
                ) : null}
              </span>
            }
          />
        ) : null}
        {detalle.rol ? <Campo nombre="Rol" valor={detalle.rol} /> : null}
        {detalle.user_agent ? (
          <Campo nombre="Navegador y sistema" valor={detalle.user_agent} />
        ) : null}
        {detalle.resuelto_en ? (
          <Campo nombre="Resuelto en" valor={fechaHora(detalle.resuelto_en) ?? '—'} />
        ) : null}
      </dl>

      {detalle.contexto ? (
        <div>
          <p className="mb-2 text-small font-semibold uppercase tracking-wide text-muted-foreground">
            Contexto
          </p>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-card border border-border bg-surface-subtle p-3 font-mono text-xs text-foreground">
            {JSON.stringify(detalle.contexto, null, 2)}
          </pre>
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-small font-semibold uppercase tracking-wide text-muted-foreground">
          Traza
        </p>
        {detalle.traza ? (
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-card border border-border bg-surface-subtle p-3 font-mono text-xs text-foreground">
            {detalle.traza}
          </pre>
        ) : (
          <p className="text-muted-foreground">Sin traza registrada.</p>
        )}
      </div>

      <div>
        <p className="mb-2 text-small font-semibold uppercase tracking-wide text-muted-foreground">
          Últimas ocurrencias
        </p>
        <ul className="space-y-2">
          {detalle.ultimas_ocurrencias.map((ocurrencia) => (
            <li
              key={ocurrencia.id}
              className="flex flex-col gap-1 rounded-card border border-border p-2.5"
            >
              <span className="flex flex-wrap items-center gap-2 text-small text-muted-foreground">
                <span className="tabular-nums">{fechaHora(ocurrencia.ocurrido_en) ?? '—'}</span>
                <Badge tone={ocurrencia.severidad === 'warning' ? 'warning' : 'danger'}>
                  {ocurrencia.severidad === 'warning' ? 'Aviso' : 'Error'}
                </Badge>
                <Badge tone={ocurrencia.resuelto ? 'success' : 'warning'}>
                  {ocurrencia.resuelto ? 'Resuelto' : 'Pendiente'}
                </Badge>
                {ocurrencia.codigo_error ? (
                  <code className="break-all font-mono">{ocurrencia.codigo_error}</code>
                ) : null}
                {ocurrencia.request_id ? (
                  <code className="break-all font-mono">{ocurrencia.request_id}</code>
                ) : null}
              </span>
              <span className="break-words">{ocurrencia.mensaje}</span>
              {ocurrencia.usuario_nombre ? (
                <span className="text-xs text-muted-foreground">
                  {ocurrencia.usuario_nombre}
                  {ocurrencia.rol ? ` · ${ocurrencia.rol}` : ''}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
