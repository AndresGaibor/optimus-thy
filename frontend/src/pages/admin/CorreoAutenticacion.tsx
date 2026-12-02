import { Callout, Field, Input } from '../../design-system';
import type { ConfiguracionCorreo } from '../../api/correo';
import type { ErroresServidor } from './correoServidor';
import { CorreoServidorSeccion } from './CorreoServidorSeccion';

export interface CorreoAutenticacionProps {
  preset: 'gmail' | 'otro';
  guardada: ConfiguracionCorreo;
  borrador: ConfiguracionCorreo;
  password: string;
  errores: ErroresServidor;
  guardando: boolean;
  onChange: (parcial: Partial<ConfiguracionCorreo>) => void;
  onPassword: (password: string) => void;
}

/**
 * Sección «Autenticación» del servidor SMTP, con la ayuda de Gmail.
 *
 * ## Cuándo usarlo
 * Dentro del formulario del servidor, entre «Conexión SMTP» e «Identidad del remitente».
 * ## Cuándo no usarlo
 * Fuera del formulario SMTP o con un proveedor que no sea Gmail si la ayuda no aplica.
 * ## Anatomía
 * Campos de usuario y contraseña, y un aviso con los pasos y enlaces para obtener la
 * contraseña de aplicación de Gmail.
 * ## Accesibilidad
 * Cada campo conserva su etiqueta; los enlaces abren en pestaña nueva y lo anuncian con
 * texto solo para lectores de pantalla.
 * ## Responsive
 * Una columna en móvil y dos columnas desde el breakpoint `sm`.
 */
export function CorreoAutenticacion({
  preset,
  guardada,
  borrador,
  password,
  errores,
  guardando,
  onChange,
  onPassword,
}: CorreoAutenticacionProps) {
  const ayudaPassword = guardada.tiene_password
    ? 'Déjala vacía para conservar la contraseña guardada.'
    : preset === 'gmail'
      ? 'En Gmail usa una contraseña de aplicación de 16 caracteres.'
      : 'Introduce la contraseña de tu servidor SMTP.';

  return (
    <CorreoServidorSeccion titulo="Autenticación" className="border-t border-border">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Usuario SMTP" error={errores.usuario}>
          <Input
            value={borrador.usuario}
            autoComplete="username"
            disabled={guardando}
            onChange={(evento) => onChange({ usuario: evento.target.value })}
          />
        </Field>
        <Field label="Contraseña" hint={ayudaPassword} error={errores.password}>
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            placeholder={guardada.tiene_password ? 'Sin cambios' : ''}
            disabled={guardando}
            onChange={(evento) => onPassword(evento.target.value)}
          />
        </Field>
      </div>

      {preset === 'gmail' ? (
        <Callout tone="info" title="Contraseña de aplicación de Gmail" className="mt-4">
          <p>Gmail no acepta la contraseña normal de la cuenta. Sigue estos pasos:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              <a
                className="inline-flex min-h-7 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noreferrer"
              >
                Activar la verificación en dos pasos
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </li>
            <li>
              <a
                className="inline-flex min-h-7 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
              >
                Crear la contraseña de aplicación
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            </li>
          </ol>
          <p className="mt-2 text-muted-foreground">
            Si usas Google Workspace, el administrador del dominio debe permitir las contraseñas de
            aplicación.
          </p>
        </Callout>
      ) : null}
    </CorreoServidorSeccion>
  );
}
