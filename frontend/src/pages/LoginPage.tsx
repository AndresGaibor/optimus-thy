import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Callout, Field, Input } from '../design-system';
import { AuthLayout } from '../design-system/components/organisms/AuthLayout';
import type { LoginChallenge } from '../api/auth';
import { useSession } from '../session/SessionContext';
import { homePathFor } from '../session/roles';
import { AuthPasswordInput } from './AuthPasswordInput';
import { LoginChallengeForm } from './LoginChallengeForm';

const ERROR_GENERICO = 'No se pudo iniciar sesión. Comprueba tu conexión y vuelve a intentarlo.';

export function LoginPage() {
  const { login, verificarOtp, debeCambiarPassword, estado } = useSession();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [desafio, setDesafio] = useState<LoginChallenge | null>(null);
  const [codigo, setCodigo] = useState('');
  const [recuperacion, setRecuperacion] = useState(false);
  const enviandoRef = useRef(false);

  useEffect(() => {
    if (estado === 'autenticado' && debeCambiarPassword) {
      navigate('/cambiar-password', { replace: true });
    }
  }, [estado, debeCambiarPassword, navigate]);

  const volverAlLogin = () => {
    if (enviandoRef.current) return;
    setDesafio(null);
    setCodigo('');
    setPassword('');
    setError(null);
    setRecuperacion(false);
  };

  const alternarMetodo = () => {
    if (enviandoRef.current) return;
    setRecuperacion((valor) => !valor);
    setCodigo('');
    setError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    setError(null);
    setEnviando(true);
    try {
      const res = await login(correo, password);
      if (!res.ok) {
        if (res.challenge) {
          setDesafio(res.challenge);
          setCodigo('');
          setPassword('');
          return;
        }
        setError(res.mensaje);
        return;
      }
      navigate(homePathFor(res.rol));
    } catch {
      setError(ERROR_GENERICO);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  const onVerificar = async (e: FormEvent) => {
    e.preventDefault();
    if (!desafio || enviandoRef.current) return;
    enviandoRef.current = true;
    setError(null);
    setEnviando(true);
    try {
      const res = await verificarOtp(desafio.desafio, codigo.trim());
      if (!res.ok) {
        setError(
          res.mensaje === 'El código no es válido.' && recuperacion
            ? 'Ese código de recuperación no es válido o ya se utilizó.'
            : res.mensaje,
        );
        if (res.codigo === 'desafio_expirado') {
          setDesafio(null);
          setCodigo('');
          setPassword('');
          setRecuperacion(false);
        }
        return;
      }
      setDesafio(null);
      setCodigo('');
      setRecuperacion(false);
      navigate(homePathFor(res.rol));
    } catch {
      setError(ERROR_GENERICO);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  if (desafio) {
    return (
      <LoginChallengeForm
        desafio={desafio}
        recuperacion={recuperacion}
        codigo={codigo}
        error={error}
        enviando={enviando}
        onCodigo={setCodigo}
        onVerificar={onVerificar}
        onVolver={volverAlLogin}
        onAlternar={alternarMetodo}
      />
    );
  }

  return (
    <AuthLayout
      title="Iniciar sesión"
      description="Introduce tus credenciales para continuar."
      topAction={
        <Link
          to="/"
          className="inline-flex min-h-7 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Volver al inicio
        </Link>
      }
    >
      <form className="grid gap-5" onSubmit={onSubmit} noValidate>
        <Field label="Correo electrónico" required>
          <Input
            type="email"
            name="correo"
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
            className="h-12 px-3.5"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </Field>
        <Field label="Contraseña" required>
          <AuthPasswordInput
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="h-12 px-3.5"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
        </Field>
        <Link
          to="/login/recuperar"
          className="inline-flex min-h-7 items-center justify-self-end text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
        {error ? (
          <Callout id="login-error" tone="danger" role="alert">
            {error}
          </Callout>
        ) : null}
        <Button type="submit" className="h-12 w-full font-semibold" loading={enviando}>
          {enviando ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </Button>
      </form>
    </AuthLayout>
  );
}
