import { CircleCheck, MailCheck, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Callout } from '../design-system';

/** Confirmación neutral de la solicitud, sin revelar si la cuenta existe. */
export function EstadoEnviada() {
  return (
    <div className="grid gap-5">
      <div className="flex size-12 items-center justify-center rounded-card bg-selection text-selection-foreground">
        <MailCheck aria-hidden="true" className="size-6" />
      </div>
      <Callout tone="info">
        Si el correo pertenece a una cuenta activa, recibirás un enlace para restablecer tu
        contraseña. Revisa también la carpeta de correo no deseado.
      </Callout>
      <Button asChild variant="outline" className="h-12 w-full">
        <Link to="/login">Volver al inicio de sesión</Link>
      </Button>
    </div>
  );
}

/** Error de la solicitud con una salida funcional para pedir otro enlace. */
export function EstadoError({ error }: { error?: string | null }) {
  return (
    <div className="grid gap-5">
      <div className="flex size-12 items-center justify-center rounded-card bg-danger/10 text-danger">
        <TriangleAlert aria-hidden="true" className="size-6" />
      </div>
      <Callout tone="danger" role="alert">
        {error ?? 'Reintenta en un momento o solicita un enlace nuevo.'}
      </Callout>
      <Link
        to="/login/recuperar"
        className="inline-flex min-h-7 w-fit items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Solicitar otro enlace
      </Link>
    </div>
  );
}

/** Enlace caducado o ya utilizado; permite solicitar uno nuevo. */
export function EstadoEnlaceExpirado() {
  return (
    <div className="grid gap-5">
      <div className="flex size-12 items-center justify-center rounded-card bg-warning/10 text-warning">
        <TriangleAlert aria-hidden="true" className="size-6" />
      </div>
      <Callout tone="warning" role="alert">
        El enlace pudo caducar o haber sido utilizado. Solicita uno nuevo para continuar.
      </Callout>
      <Button asChild className="h-12 w-full">
        <Link to="/login/recuperar">Solicitar otro enlace</Link>
      </Button>
    </div>
  );
}

/** Confirmación final del restablecimiento. */
export function EstadoCompletada() {
  return (
    <div className="grid gap-5">
      <div className="flex size-12 items-center justify-center rounded-card bg-success/10 text-success">
        <CircleCheck aria-hidden="true" className="size-6" />
      </div>
      <Callout tone="success">
        Ya puedes entrar con tu contraseña nueva. Cerramos las sesiones que estaban abiertas.
      </Callout>
      <Button asChild className="h-12 w-full font-semibold">
        <Link to="/login">Iniciar sesión</Link>
      </Button>
    </div>
  );
}
