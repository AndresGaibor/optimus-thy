import { CircleAlert, CircleCheck, Send } from 'lucide-react';
import { Badge, Button, Callout, Card } from '../../design-system';
import type { ConfiguracionCorreo } from '../../api/correo';
import type { MensajeCorreo } from './CorreoServidorForm';

export interface CorreoEstadoServidorProps {
  /** Última configuración confirmada por el servidor; nunca el borrador. */
  guardada: ConfiguracionCorreo;
  /** Hay una operación de guardado en curso. */
  guardando: boolean;
  /** Hay una prueba en curso, también la iniciada desde la plantilla. */
  probando: boolean;
  /** El borrador difiere de la configuración guardada. */
  sinGuardar: boolean;
  /** Motivo por el que una operación de plantilla impide enviar la prueba. */
  bloqueoPlantilla?: string | null;
  /** Resultado de la última prueba enviada en esta sesión. */
  mensaje: MensajeCorreo | null;
  /** Aviso de que no se pudo actualizar el estado registrado tras la prueba. */
  avisoEstado?: string | null;
  /** Envía la prueba con la configuración guardada. */
  onProbar: () => void;
}

function fechaDeLaPrueba(valor: string | null): string | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(
    fecha,
  );
}

function motivoDeBloqueo(
  guardada: ConfiguracionCorreo,
  guardando: boolean,
  probando: boolean,
  sinGuardar: boolean,
  bloqueoPlantilla: string | null | undefined,
): string | null {
  if (probando) return 'Enviando la prueba…';
  if (guardando) return 'Espera a que termine el guardado.';
  if (bloqueoPlantilla) return bloqueoPlantilla;
  if (sinGuardar) return 'Guarda o descarta los cambios antes de enviar una prueba.';
  if (!guardada.activo) {
    return 'Activa el correo saliente y guarda los cambios para enviar una prueba.';
  }
  if (!guardada.tiene_password) return 'Guarda una contraseña SMTP para enviar una prueba.';
  return null;
}

/**
 * Panel con el estado de la configuración guardada y el envío de la prueba.
 *
 * ## Cuándo usarlo
 * Junto al formulario SMTP, para separar lo que ya está guardado del borrador editable.
 * ## Cuándo no usarlo
 * No lo uses para editar la configuración ni para afirmar que el servicio está conectado.
 * ## Anatomía
 * Título, insignia de activo, servidor, credenciales, última prueba y acción de prueba.
 * ## Accesibilidad
 * La insignia usa texto explícito además del color; el motivo del bloqueo se anuncia con
 * `aria-live` y el resultado de la prueba llega como mensaje de estado o de alerta.
 * ## Responsive
 * Ocupa el ancho del panel lateral en escritorio y una columna completa al apilarse.
 */
export function CorreoEstadoServidor({
  guardada,
  guardando,
  probando,
  sinGuardar,
  bloqueoPlantilla,
  mensaje,
  avisoEstado,
  onProbar,
}: CorreoEstadoServidorProps) {
  const fecha = fechaDeLaPrueba(guardada.ultima_prueba_en);
  const motivo = motivoDeBloqueo(guardada, guardando, probando, sinGuardar, bloqueoPlantilla);
  const puedeProbar = motivo === null;

  return (
    <Card className="flex flex-col gap-4 p-5 shadow-none">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">Estado del correo</h2>
        <p className="text-sm text-muted-foreground">Configuración guardada</p>
      </div>

      <div className="flex flex-col gap-3">
        <Badge tone={guardada.activo ? 'success' : 'neutral'}>
          {guardada.activo ? 'Correo activo' : 'Correo inactivo'}
        </Badge>

        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-muted-foreground">Servidor</dt>
            <dd className="break-all font-medium text-foreground">
              {guardada.host}:{guardada.puerto}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-muted-foreground">Credenciales</dt>
            <dd className="font-medium text-foreground">
              {guardada.tiene_password ? 'Contraseña almacenada' : 'Sin contraseña almacenada'}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground">Última prueba</dt>
            <dd className="font-medium">
              {!guardada.ultima_prueba_en ? (
                <span className="text-muted-foreground">
                  Todavía no se ha realizado una prueba registrada.
                </span>
              ) : guardada.ultima_prueba_ok === true ? (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <CircleCheck aria-hidden="true" className="size-4" />
                  Envío correcto
                </span>
              ) : guardada.ultima_prueba_ok === false ? (
                <span className="inline-flex items-center gap-1.5 text-danger">
                  <CircleAlert aria-hidden="true" className="size-4" />
                  El envío falló
                </span>
              ) : (
                <span className="text-muted-foreground">Resultado no disponible</span>
              )}
            </dd>
            {fecha ? <dd className="text-muted-foreground">{fecha}</dd> : null}
          </div>
        </dl>

        <p className="text-sm text-muted-foreground">
          El resultado corresponde al último envío de prueba registrado.
        </p>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onProbar}
          loading={probando}
          disabled={!puedeProbar}
        >
          {probando ? null : <Send aria-hidden="true" className="size-4" />}
          {probando ? 'Enviando…' : 'Enviar prueba'}
        </Button>
        <p className="text-sm text-muted-foreground">
          Se envía a tu cuenta de administrador utilizando la configuración guardada.
        </p>
        {motivo ? (
          <p className="text-sm text-warning" aria-live="polite">
            {motivo}
          </p>
        ) : null}
      </div>

      {avisoEstado ? (
        <Callout tone="warning" role="alert">
          {avisoEstado}
        </Callout>
      ) : null}

      {mensaje ? (
        <Callout
          tone={mensaje.tipo === 'ok' ? 'success' : 'danger'}
          role={mensaje.tipo === 'ok' ? 'status' : 'alert'}
        >
          {mensaje.texto}
        </Callout>
      ) : null}
    </Card>
  );
}
