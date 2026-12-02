import { Button, Callout } from '../../design-system';

interface CasoAvisosProps {
  analizando: string | null;
  errorOperacion: string | null;
  errorConsulta: string | null;
  aviso: string | null;
  onReintentarConsulta: () => void;
}

/** Avisos de operación visible en cualquier pestaña del caso. */
export function CasoAvisos({
  analizando,
  errorOperacion,
  errorConsulta,
  aviso,
  onReintentarConsulta,
}: CasoAvisosProps) {
  return (
    <>
      {analizando ? (
        <Callout tone="info" title="Inferencia en curso" role="status">
          El trabajo sigue en el servidor aunque cambies de pestaña.
        </Callout>
      ) : null}
      {errorOperacion ? (
        <Callout tone="danger" title="Operación no completada" role="alert">
          {errorOperacion}
        </Callout>
      ) : null}
      {errorConsulta ? (
        <Callout tone="warning" title="Estado del trabajo sin confirmar">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{errorConsulta}</span>
            <Button variant="secondary" size="sm" onClick={onReintentarConsulta}>
              Reintentar consulta
            </Button>
          </div>
        </Callout>
      ) : null}
      {aviso ? (
        <Callout tone="success" role="status">
          {aviso}
        </Callout>
      ) : null}
    </>
  );
}
