import { Button } from '../../../design-system';
import type { Paso } from './compartidos';

interface PieConclusionProps {
  paso: Paso;
  enviando: boolean;
  errorEnvio: boolean;
  errorCodigo: string | null;
  errorAcceso: 401 | 403 | 404 | null;
  incierto: boolean;
  reintentoDisponible: boolean;
  puedeRegistrar: boolean;
  avisoCierre: boolean;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
  onSeguirEditando: () => void;
  onCerrarSinGuardar: () => void;
  onCerrar: () => void;
}

/** Acciones al pie del panel según el paso; durante el envío no permite cerrar ni volver. */
export function PieConclusion({
  paso,
  enviando,
  errorEnvio,
  errorCodigo,
  errorAcceso,
  incierto,
  reintentoDisponible,
  puedeRegistrar,
  avisoCierre,
  onVolver,
  onRevisar,
  onEnviar,
  onSeguirEditando,
  onCerrarSinGuardar,
  onCerrar,
}: PieConclusionProps) {
  if (avisoCierre) {
    return (
      <>
        <Button variant="outline" disabled={enviando} onClick={onSeguirEditando}>
          Seguir editando
        </Button>
        <Button variant="secondary" disabled={enviando} onClick={onCerrarSinGuardar}>
          Cerrar sin guardar
        </Button>
      </>
    );
  }
  if (paso === 'consulta') {
    return (
      <Button variant="outline" onClick={onCerrar}>
        Cancelar
      </Button>
    );
  }
  if (paso === 'lectura') {
    return <Button onClick={onCerrar}>Cerrar</Button>;
  }
  if (errorAcceso !== null || errorCodigo === 'sin_consentimiento') {
    return <Button onClick={onCerrar}>Cerrar</Button>;
  }

  if (paso === 'formulario') {
    return (
      <>
        <Button variant="outline" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button disabled={!puedeRegistrar} onClick={onRevisar}>
          Revisar conclusión
        </Button>
      </>
    );
  }
  if (incierto) {
    return (
      <>
        <Button variant="outline" onClick={onCerrar}>
          Cerrar
        </Button>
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
