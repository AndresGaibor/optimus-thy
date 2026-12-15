import { Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Button } from '../../../design-system';
import { DialogoVisor } from './DialogoVisor';

export interface AbrirVisorProps {
  /** Ecografías del caso, en el orden de navegación. */
  imagenes: ImagenCaso[];
  /** Texto del disparador; por defecto, `Gestionar ecografías`. */
  etiqueta?: string;
}

/** Punto de montaje compatible del visor para consumidores que no usan la galería. */
export function AbrirVisor({ imagenes, etiqueta = 'Gestionar ecografías' }: AbrirVisorProps) {
  const [abierto, setAbierto] = useState(false);
  const [imagenId, setImagenId] = useState<string | null>(imagenes[0]?.id ?? null);

  useEffect(() => {
    setImagenId((actual) =>
      actual !== null && imagenes.some((imagen) => imagen.id === actual)
        ? actual
        : (imagenes[0]?.id ?? null),
    );
  }, [imagenes]);

  if (imagenes.length === 0) return null;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setImagenId(imagenes[0]?.id ?? null);
          setAbierto(true);
        }}
      >
        <Maximize2 aria-hidden="true" />
        {etiqueta}
      </Button>
      <DialogoVisor
        imagenes={imagenes}
        imagenId={imagenId}
        abierto={abierto}
        onOpenChange={setAbierto}
        onImagenChange={setImagenId}
      />
    </>
  );
}
