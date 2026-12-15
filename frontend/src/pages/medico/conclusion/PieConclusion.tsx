import { Button, DialogClose } from '../../../design-system';
import type { Paso } from './compartidos';

interface PieConclusionProps {
  paso: Paso;
  enviando: boolean;
  errorEnvio: boolean;
  errorAcceso: 401 | 403 | 404 | null;
  incierto: boolean;
  reintentoDisponible: boolean;
  puedeRegistrar: boolean;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
}

/** Acciones al pie del diálogo según el paso; durante el envío no permite cerrar ni volver. */
export function PieConclusion({
  paso,
  enviando,
  errorEnvio,
  errorAcceso,
  incierto,
  reintentoDisponible,
  puedeRegistrar,
  onVolver,
  onRevisar,
  onEnviar,
}: PieConclusionProps) {
  if (paso === 'consulta') {
    return (
      <DialogClose asChild>
        <Button variant="outline">Cancelar</Button>
      </DialogClose>
    );
  }
  if (paso === 'lectura') {
    return (
      <DialogClose asChild>
        <Button>Cerrar</Button>
      </DialogClose>
    );
  }
  if (errorAcceso !== null) {
    return (
      <DialogClose asChild>
        <Button>Cerrar</Button>
      </DialogClose>
    );
  }

  if (paso === 'formulario') {
    return (
      <>
        <DialogClose asChild>
          <Button variant="outline">Cancelar</Button>
        </DialogClose>
        <Button disabled={!puedeRegistrar} onClick={onRevisar}>
          Revisar conclusión
        </Button>
      </>
    );
  }
  if (incierto) {
    return (
      <>
        <DialogClose asChild>
          <Button variant="outline">Cerrar</Button>
        </DialogClose>
        {reintentoDisponible ? (
          <Button disabled={!puedeRegistrar} loading={enviando} onClick={onEnviar}>
            Reintentar registro
          </Button>
        ) : null}
      </>
    );
  }
  return (
    <>
      <Button variant="outline" disabled={enviando} onClick={onVolver}>
        Volver a editar
      </Button>
      <Button disabled={!puedeRegistrar} loading={enviando} onClick={onEnviar}>
        {errorEnvio ? 'Reintentar registro' : 'Registrar conclusión'}
      </Button>
    </>
  );
}
