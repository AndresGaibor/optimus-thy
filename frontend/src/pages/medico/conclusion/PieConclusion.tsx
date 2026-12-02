import { Button, DialogClose } from '../../../design-system';
import type { Paso } from './compartidos';

interface PieConclusionProps {
  paso: Paso;
  enviando: boolean;
  errorEnvio: boolean;
  incierto: boolean;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
  onCerrar: () => void;
}

/** Acciones al pie del diálogo según el paso; durante el envío no permite cerrar ni volver. */
export function PieConclusion({
  paso,
  enviando,
  errorEnvio,
  incierto,
  onVolver,
  onRevisar,
  onEnviar,
  onCerrar,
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
  if (paso === 'formulario') {
    return (
      <>
        <DialogClose asChild>
          <Button variant="outline">Cancelar</Button>
        </DialogClose>
        <Button onClick={onRevisar}>Revisar conclusión</Button>
      </>
    );
  }
  if (incierto) {
    return <Button onClick={onCerrar}>Cerrar</Button>;
  }
  return (
    <>
      <Button variant="outline" disabled={enviando} onClick={onVolver}>
        Volver a editar
      </Button>
      <Button loading={enviando} onClick={onEnviar}>
        {errorEnvio ? 'Reintentar registro' : 'Registrar conclusión'}
      </Button>
    </>
  );
}
