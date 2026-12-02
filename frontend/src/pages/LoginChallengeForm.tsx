import { ShieldCheck } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button, Callout, Field, Input } from '../design-system';
import { AuthLayout } from '../design-system/components/organisms/AuthLayout';
import type { LoginChallenge } from '../api/auth';

export interface LoginChallengeFormProps {
  desafio: LoginChallenge;
  recuperacion: boolean;
  codigo: string;
  error: string | null;
  enviando: boolean;
  onCodigo: (valor: string) => void;
  onVerificar: (evento: FormEvent) => void;
  onVolver: () => void;
  onAlternar: () => void;
}

/**
 * Segundo factor del acceso: TOTP o código de recuperación.
 *
 * ## Cuándo usarlo
 * Cuando `POST /auth/login` devuelve un desafío que exige un código adicional.
 * ## Cuándo no usarlo
 * No lo uses para el inicio de sesión inicial ni para recuperar la contraseña.
 * ## Anatomía
 * Marco de acceso, icono de escudo, un único campo, error, verificación y cambio de método.
 * ## Accesibilidad
 * El título cambia con el método y recibe el foco; las acciones se deshabilitan durante el envío.
 * ## Responsive
 * Hereda la columna adaptable de `AuthLayout`; el campo ocupa el ancho disponible.
 */
export function LoginChallengeForm({
  desafio,
  recuperacion,
  codigo,
  error,
  enviando,
  onCodigo,
  onVerificar,
  onVolver,
  onAlternar,
}: LoginChallengeFormProps) {
  const minutos = Math.max(1, Math.round(desafio.segundos_para_expirar / 60));

  return (
    <AuthLayout
      title={recuperacion ? 'Usa un código de recuperación' : 'Verifica tu identidad'}
      description={
        recuperacion
          ? 'Introduce uno de los códigos de recuperación que guardaste al activar el segundo factor.'
          : `Introduce el código de seis dígitos de tu aplicación de autenticación. El código tiene una vigencia de ${minutos} ${
              minutos === 1 ? 'minuto' : 'minutos'
            } desde que se solicitó.`
      }
      topAction={
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          disabled={enviando}
          onClick={onVolver}
        >
          Volver al inicio de sesión
        </Button>
      }
      icon={
        <div className="flex size-12 items-center justify-center rounded-card bg-selection text-selection-foreground">
          <ShieldCheck aria-hidden="true" className="size-6" />
        </div>
      }
    >
      <form className="grid gap-5" onSubmit={onVerificar} noValidate>
        <Field label={recuperacion ? 'Código de recuperación' : 'Código de seis dígitos'} required>
          <Input
            name="codigo"
            autoComplete="one-time-code"
            inputMode={recuperacion ? 'text' : 'numeric'}
            value={codigo}
            onChange={(e) => onCodigo(e.target.value)}
            required
            className={recuperacion ? 'h-12' : 'h-12 text-xl tabular-nums tracking-widest'}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </Field>
        {error ? (
          <Callout id="login-error" tone="danger" role="alert">
            {error}
          </Callout>
        ) : null}
        <Button
          type="submit"
          className="h-12 w-full"
          loading={enviando}
          disabled={codigo.trim() === ''}
        >
          {enviando ? 'Verificando…' : 'Verificar código'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          disabled={enviando}
          onClick={onAlternar}
        >
          {recuperacion ? 'Usar un código de la aplicación' : 'Usar un código de recuperación'}
        </Button>
      </form>
    </AuthLayout>
  );
}
