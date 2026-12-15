import { ArrowLeft, Download, X } from 'lucide-react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Button, DialogClose } from '../../../design-system';
import { nombreDescarga } from './formato';

interface VisorEncabezadoProps {
  imagen: ImagenCaso;
  /** Se abrió desde la página del caso. */
  desdeCaso: boolean;
  /** Códigos disponibles para orientar sin inventar datos. */
  contexto?: { codigoCaso?: string; codigoPaciente?: string };
}

/** Encabezado del visor: salida, título, contexto y descarga. */
export function VisorEncabezado({ imagen, desdeCaso, contexto }: VisorEncabezadoProps) {
  const codigos = [contexto?.codigoCaso, contexto?.codigoPaciente].filter(Boolean);

  return (
    <header className="visor-header">
      <div className="visor-header-left">
        <DialogClose asChild>
          <Button
            variant="ghost"
            className="visor-control"
            aria-label={desdeCaso ? 'Volver al caso' : 'Cerrar visor'}
          >
            <ArrowLeft aria-hidden="true" />
            <span className="visor-accion-texto">
              {desdeCaso ? 'Volver al caso' : 'Cerrar visor'}
            </span>
          </Button>
        </DialogClose>
        <div className="flex min-w-0 flex-col">
          <h2 className="visor-header-title">
            {desdeCaso ? 'Gestionar ecografías' : 'Visor de ecografías'}
          </h2>
          {codigos.length > 0 ? <p className="visor-context">{codigos.join(' · ')}</p> : null}
        </div>
      </div>
      <div className="visor-header-right">
        <Button asChild variant="ghost" size="icon" className="visor-control">
          <a
            href={imagen.url}
            download={nombreDescarga(imagen)}
            aria-label="Descargar imagen"
            title="Descargar imagen"
          >
            <Download aria-hidden="true" />
          </a>
        </Button>
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon"
            className="visor-control"
            aria-label="Cerrar ventana del visor"
            title="Cerrar"
          >
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </div>
    </header>
  );
}
