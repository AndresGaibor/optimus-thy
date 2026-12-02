import { useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose } from '../../design-system';
import { revocarConsentimiento, type Consentimiento } from '../../api/consentimientos';
import { FINALIDADES } from './casoUtils';
import { formatearFecha } from './formato';

interface RevocarConsentimientoDialogProps {
  consentimiento: Consentimiento | null;
  casoId: string;
  onCerrar: () => void;
  onRevocado: () => void | Promise<void>;
}

/** Confirmación de revocación con efecto inmediato y sin acciones destructivas. */
export function RevocarConsentimientoDialog({
  consentimiento,
  casoId,
  onCerrar,
  onRevocado,
}: RevocarConsentimientoDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const enviando = useRef(false);

  useEffect(() => {
    setError(null);
  }, [consentimiento]);

  const confirmar = async () => {
    if (!consentimiento || enviando.current) return;
    enviando.current = true;
    setProcesando(true);
    setError(null);
    try {
      await revocarConsentimiento(casoId, consentimiento.id);
      await onRevocado();
      onCerrar();
    } catch {
      setError('No se pudo revocar el consentimiento. Reintenta la operación.');
    } finally {
      enviando.current = false;
      setProcesando(false);
    }
  };

  return (
    <Dialog
      open={consentimiento !== null}
      onOpenChange={(abierto) => {
        if (!abierto && !enviando.current) onCerrar();
      }}
      title="Revocar consentimiento"
      description="El retiro tiene efecto inmediato. No se cancelan automáticamente los trabajos ya encolados."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary" disabled={procesando}>
              Cancelar
            </Button>
          </DialogClose>
          <Button onClick={() => void confirmar()} loading={procesando}>
            {procesando ? 'Revocando…' : 'Confirmar revocación'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Callout tone="danger" role="alert">
            {error}
          </Callout>
        ) : null}
        {consentimiento ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Finalidad</dt>
              <dd className="text-sm text-foreground">
                {FINALIDADES[consentimiento.base_legal] ?? consentimiento.base_legal}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Versión del texto</dt>
              <dd className="text-sm text-foreground">{consentimiento.version_texto}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Fecha de registro</dt>
              <dd className="text-sm text-foreground">
                {formatearFecha(consentimiento.otorgado_en)}
              </dd>
            </div>
          </dl>
        ) : null}
        {consentimiento?.base_legal === 'atencion_de_salud' ? (
          <Callout tone="warning">
            Si no queda otro consentimiento vigente de atención de salud, no podrán iniciarse nuevas
            inferencias.
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
