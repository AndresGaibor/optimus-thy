import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, Field, Input } from '../design-system';
import { AuthLayout } from '../design-system/components/organisms/AuthLayout';
import { AuthPasswordInput } from './AuthPasswordInput';
import {
  EstadoCompletada,
  EstadoEnlaceExpirado,
  EstadoEnviada,
  EstadoError,
} from './AuthRecoveryEstados';

export type EstadoRecuperacion =
  'solicitud' | 'enviada' | 'error' | 'enlace-expirado' | 'nueva-contrasena' | 'completada';

export interface PasswordRecoveryPageProps {
  /** Estado visual de la pantalla; por defecto, `solicitud`. */
  estado?: EstadoRecuperacion;
  /** Mensaje de error ya apto para el usuario. */
  error?: string | null;
  /** Deshabilita los formularios mientras la petición está en curso. */
  enviando?: boolean;
  /** Envía la solicitud; sin este callback la pantalla es solo visual. */
  onSolicitar?: (correo: string) => void;
  /** Confirma la contraseña nueva; sin este callback la pantalla es solo visual. */
  onRestablecer?: (password: string) => void;
}

const titulos: Record<EstadoRecuperacion, string> = {
  solicitud: 'Recuperar contraseña',
  enviada: 'Revisa tu correo',
  error: 'No se pudo completar',
  'enlace-expirado': 'El enlace ya no es válido',
  'nueva-contrasena': 'Crea una contraseña nueva',
  completada: 'Contraseña actualizada',
};

const descripciones: Record<EstadoRecuperacion, string> = {
  solicitud: 'Introduce el correo asociado a tu cuenta.',
  enviada: 'Revisa tu bandeja de entrada.',
  error: 'La solicitud no se pudo completar.',
  'enlace-expirado': 'El enlace pudo caducar o haber sido utilizado.',
  'nueva-contrasena': 'Elige una contraseña nueva para tu cuenta.',
  completada: 'Ya puedes entrar con tu contraseña nueva.',
};

const MINIMO_PASSWORD = 12;

/**
 * Presenta y completa el proceso de recuperación de contraseña.
 *
 * ## Cuándo usarlo
 * Para pedir el enlace de recuperación y para elegir la contraseña nueva desde el enlace.
 * ## Cuándo no usarlo
 * No lo uses para iniciar sesión ni para administrar usuarios.
 * ## Anatomía
 * Marco de acceso, icono y mensaje del estado, formulario del paso correspondiente y acciones.
 * ## Accesibilidad
 * Un único `h1`, etiquetas visibles, errores asociados a cada campo y mensajes con `role="alert"`.
 * ## Responsive
 * El panel mantiene el ancho adaptable de `AuthLayout` y los campos ocupan el espacio disponible.
 */
export function PasswordRecoveryPage({
  estado = 'solicitud',
  error = null,
  enviando = false,
  onSolicitar,
  onRestablecer,
}: PasswordRecoveryPageProps) {
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [repeticion, setRepeticion] = useState('');
  const [errorPassword, setErrorPassword] = useState<string | null>(null);
  const [errorRepeticion, setErrorRepeticion] = useState<string | null>(null);
  const enviandoRef = useRef(false);

  useEffect(() => {
    if (!enviando) enviandoRef.current = false;
  }, [enviando]);

  const solicitar = (evento: FormEvent) => {
    evento.preventDefault();
    if (enviandoRef.current || enviando) return;
    enviandoRef.current = true;
    setErrorPassword(null);
    if (!correo.trim()) {
      setErrorPassword('Escribe tu correo electrónico.');
      enviandoRef.current = false;
      return;
    }
    onSolicitar?.(correo.trim());
  };

  const restablecer = (evento: FormEvent) => {
    evento.preventDefault();
    if (enviandoRef.current || enviando) return;
    enviandoRef.current = true;
    setErrorPassword(null);
    setErrorRepeticion(null);
    if (password.length < MINIMO_PASSWORD) {
      setErrorPassword(`Usa al menos ${MINIMO_PASSWORD} caracteres.`);
      enviandoRef.current = false;
      return;
    }
    if (password !== repeticion) {
      setErrorRepeticion('Las contraseñas no coinciden.');
      enviandoRef.current = false;
      return;
    }
    onRestablecer?.(password);
  };

  const volver = (
    <Link
      to="/login"
      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      Volver al inicio de sesión
    </Link>
  );

  const contenido = (() => {
    if (estado === 'solicitud') {
      return (
        <form onSubmit={solicitar} className="grid gap-5" noValidate>
          <Field label="Correo electrónico" required error={errorPassword ?? undefined}>
            <Input
              type="email"
              autoComplete="email"
              value={correo}
              onChange={(evento) => setCorreo(evento.target.value)}
              required
              className="h-12 px-3.5"
              aria-invalid={Boolean(errorPassword)}
            />
          </Field>
          {error ? (
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
          ) : null}
          <Button
            type="submit"
            className="h-12 w-full font-semibold"
            loading={enviando}
            disabled={enviando}
          >
            {enviando ? 'Enviando…' : 'Enviar enlace'}
          </Button>
        </form>
      );
    }

    if (estado === 'enviada') return <EstadoEnviada />;
    if (estado === 'error') return <EstadoError error={error} />;
    if (estado === 'enlace-expirado') return <EstadoEnlaceExpirado />;

    if (estado === 'nueva-contrasena') {
      return (
        <form onSubmit={restablecer} className="grid gap-5" noValidate>
          <Field
            label="Contraseña nueva"
            hint={`Al menos ${MINIMO_PASSWORD} caracteres.`}
            error={errorPassword ?? undefined}
            required
          >
            <AuthPasswordInput
              autoComplete="new-password"
              value={password}
              onChange={(evento) => setPassword(evento.target.value)}
              required
              className="h-12 px-3.5"
              aria-invalid={Boolean(errorPassword)}
            />
          </Field>
          <Field label="Repetir contraseña" error={errorRepeticion ?? undefined} required>
            <AuthPasswordInput
              autoComplete="new-password"
              value={repeticion}
              onChange={(evento) => setRepeticion(evento.target.value)}
              required
              className="h-12 px-3.5"
              aria-invalid={Boolean(errorRepeticion)}
            />
          </Field>
          {error ? (
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
          ) : null}
          <Button
            type="submit"
            className="h-12 w-full font-semibold"
            loading={enviando}
            disabled={enviando}
          >
            {enviando ? 'Guardando…' : 'Guardar contraseña'}
          </Button>
        </form>
      );
    }

    return <EstadoCompletada />;
  })();

  return (
    <AuthLayout
      title={titulos[estado]}
      description={descripciones[estado]}
      topAction={
        estado === 'solicitud' || estado === 'nueva-contrasena' || estado === 'enlace-expirado'
          ? volver
          : undefined
      }
    >
      {contenido}
    </AuthLayout>
  );
}
