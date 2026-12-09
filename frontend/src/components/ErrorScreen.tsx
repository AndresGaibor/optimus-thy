import { Button } from '../design-system/components/atoms/Button';
import { Callout } from '../design-system/components/molecules/Callout';

/** Motivo del fallo que determina el mensaje y las acciones disponibles. */
export type MotivoError = 'inesperado' | 'sin-conexion' | 'version-nueva';

const MENSAJES: Record<MotivoError, { titulo: string; descripcion: string }> = {
  inesperado: {
    titulo: 'No pudimos mostrar esta sección',
    descripcion:
      'Un problema inesperado interrumpió la pantalla. Tus datos no se modificaron; inténtalo de nuevo o recarga la página.',
  },
  'sin-conexion': {
    titulo: 'Sin conexión',
    descripcion:
      'No pudimos comunicarnos con el servidor. Comprueba tu conexión a internet y vuelve a intentarlo.',
  },
  'version-nueva': {
    titulo: 'Hay una versión nueva',
    descripcion:
      'La aplicación se actualizó mientras la usabas. Recarga la página para continuar con la versión más reciente.',
  },
};

export function ErrorScreen({
  motivo = 'inesperado',
  onReintentar,
  onRecargar,
}: {
  motivo?: MotivoError;
  onReintentar?: () => void;
  onRecargar?: () => void;
}) {
  const mensaje = MENSAJES[motivo];
  // Nunca se muestran detalles internos del error (trazas, SQL, rutas).
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Callout role="alert" tone="danger" title={mensaje.titulo} className="w-full max-w-lg">
        <div className="space-y-4">
          <p>{mensaje.descripcion}</p>
          {onReintentar || onRecargar ? (
            <div className="flex flex-wrap gap-2">
              {onReintentar ? (
                <Button variant="outline" onClick={onReintentar}>
                  Reintentar
                </Button>
              ) : null}
              {onRecargar ? <Button onClick={onRecargar}>Recargar la página</Button> : null}
            </div>
          ) : null}
        </div>
      </Callout>
    </div>
  );
}
