import { useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose } from '../../design-system';
import {
  ErrorMutacionConsentimiento,
  revocarConsentimiento,
  type Consentimiento,
} from '../../api/consentimientos';
import { FINALIDADES } from './casoUtils';
import { formatearFecha } from './formato';

interface RevocarConsentimientoDialogProps {
  consentimiento: Consentimiento | null;
  casoId: string;
  otroAtencionVigente?: boolean | null;
  onCerrar: () => void;
  onRevocado: () => void | Promise<void>;
}

/** Confirmación de revocación con finalidad, versión y consecuencias verificadas. */
export function RevocarConsentimientoDialog({
  consentimiento,
  casoId,
  otroAtencionVigente = null,
  onCerrar,
  onRevocado,
}: RevocarConsentimientoDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mutacion, setMutacion] = useState<'confirmada' | 'incierta' | null>(null);
  const enviando = useRef(false);
  const estadoTerminal = mutacion !== null;

  useEffect(() => {
    setError(null);
    setMutacion(null);
  }, [consentimiento?.id]);

  async function actualizarEstado() {
    if (guardando) return;
    setGuardando(true);
    try {
      await onRevocado();
      if (mutacion === 'confirmada') onCerrar();
      else {
        setError(
          'La lista se actualizó. Comprueba la vigencia antes de volver a intentar la revocación.',
        );
      }
    } catch {
      setError(
        mutacion === 'confirmada'
          ? 'La revocación está confirmada, pero no se pudo actualizar la lista.'
          : 'No se pudo confirmar la revocación ni actualizar la lista.',
      );
    } finally {
      setGuardando(false);
    }
  }

  async function confirmar() {
    if (!consentimiento || enviando.current || estadoTerminal) return;
    if (consentimiento.base_legal === 'atencion_de_salud' && otroAtencionVigente === null) {
      setError(
        'No se pudo verificar si hay otro consentimiento vigente. Actualiza la lista antes de revocar.',
      );
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      try {
        await revocarConsentimiento(casoId, consentimiento.id);
      } catch (fallo) {
        const esRechazo = fallo instanceof ErrorMutacionConsentimiento && fallo.tipo === 'rechazo';
        if (!esRechazo) {
          setMutacion('incierta');
          try {
            await onRevocado();
            setError(
              'No se pudo confirmar si la revocación se aplicó. Se actualizó la lista; revisa la vigencia antes de volver a intentarlo.',
            );
          } catch {
            setError(
              'No se pudo confirmar la revocación ni actualizar la lista. No vuelvas a enviarla hasta verificar su estado.',
            );
          }
        } else {
          setError('No se pudo revocar el consentimiento. Revisa el estado e inténtalo de nuevo.');
        }
        return;
      }

      setMutacion('confirmada');
      try {
        await onRevocado();
        onCerrar();
      } catch {
        setError(
          'La revocación está confirmada, pero no se pudo actualizar la lista. Reintenta la consulta antes de volver a actuar.',
        );
      }
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  }

  const consecuencia =
    consentimiento?.base_legal !== 'atencion_de_salud'
      ? null
      : otroAtencionVigente === true
        ? 'Otro consentimiento vigente de atención de salud mantendrá habilitados los nuevos análisis.'
        : otroAtencionVigente === false
          ? 'Al revocar el único consentimiento vigente de atención de salud, no podrán iniciarse nuevos análisis.'
          : 'No se pudo verificar si otro consentimiento vigente mantendrá habilitados los análisis.';

  return (
    <Dialog
      open={consentimiento !== null}
      onOpenChange={(abierto) => {
        if (!abierto && !enviando.current && !guardando) onCerrar();
      }}
      title="Revocar consentimiento"
      description="La revocación cambia la vigencia de este consentimiento. Los trabajos ya iniciados o en cola no se cancelan automáticamente; comprueba su estado por separado."
      footer={
        estadoTerminal ? (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => void actualizarEstado()} loading={guardando}>
              Actualizar estado
            </Button>
            <Button variant="outline" onClick={onCerrar} disabled={guardando}>
              Cerrar
            </Button>
          </div>
        ) : (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary" disabled={guardando}>
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={() => void confirmar()}
              loading={guardando}
              disabled={
                consentimiento?.base_legal === 'atencion_de_salud' && otroAtencionVigente === null
              }
            >
              {guardando ? 'Revocando…' : 'Confirmar revocación'}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {error ? (
          <Callout
            tone={estadoTerminal ? 'warning' : 'danger'}
            role={estadoTerminal ? 'status' : 'alert'}
          >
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
        {consecuencia ? <Callout tone="warning">{consecuencia}</Callout> : null}
      </div>
    </Dialog>
  );
}
