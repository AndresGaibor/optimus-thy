import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../design-system';
import { homePathFor } from '../session/roles';
import { useSession } from '../session/SessionContext';
import { FormularioPassword } from './perfil/FormularioPassword';

/**
 * ## Cuándo usarlo
 * Cuando la cuenta debe reemplazar una contraseña temporal antes de usar la aplicación.
 * ## Cuándo no usarlo
 * No lo uses para el cambio voluntario desde el perfil.
 * ## Anatomía
 * Tarjeta centrada con el formulario de contraseña actual y nueva.
 * ## Accesibilidad
 * Usa un encabezado principal y el formulario etiquetado del perfil.
 * ## Responsive
 * Ocupa el ancho disponible hasta 28rem y se centra verticalmente.
 */
export function CambioPasswordObligatorioPage() {
  const { rolActivo, notificarPasswordCambiada } = useSession();
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle as="h1">Cambia tu contraseña</CardTitle>
          <CardDescription>
            Esta es la primera vez que ingresas a la plataforma. Define una contraseña nueva para
            continuar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormularioPassword
            onExito={() => {
              notificarPasswordCambiada();
              navigate(rolActivo ? homePathFor(rolActivo) : '/', { replace: true });
            }}
          />
        </CardContent>
      </Card>
    </main>
  );
}
