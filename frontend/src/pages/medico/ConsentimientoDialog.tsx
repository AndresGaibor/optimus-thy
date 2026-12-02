import { useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Field, Input, Select } from '../../design-system';
import { crearConsentimiento } from '../../api/consentimientos';
import { FINALIDADES } from './casoUtils';

const PATRON_VERSION = /^[A-Za-z0-9._-]+$/;

interface ConsentimientoDialogProps {
  abierto: boolean;
  casoId: string;
  onAbiertoChange: (abierto: boolean) => void;
  onRegistrado: () => void | Promise<void>;
}

/** Registro de finalidad y versión del texto firmado; no sustituye la obtención legal. */
export function ConsentimientoDialog({
  abierto,
  casoId,
  onAbiertoChange,
  onRegistrado,
}: ConsentimientoDialogProps) {
  const [baseLegal, setBaseLegal] = useState('atencion_de_salud');
  const [version, setVersion] = useState('v1');
  const [errorVersion, setErrorVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enviando = useRef(false);

  useEffect(() => {
    if (!abierto) return;
    setBaseLegal('atencion_de_salud');
    setVersion('v1');
    setErrorVersion(null);
    setError(null);
  }, [abierto]);

  const registrar = async () => {
    if (enviando.current) return;
    const texto = version.trim();
    if (texto === '' || texto.length > 32 || !PATRON_VERSION.test(texto)) {
      setErrorVersion('Usa entre 1 y 32 caracteres: letras, números, punto, guion o guion bajo.');
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      await crearConsentimiento(casoId, baseLegal, texto);
      await onRegistrado();
      onAbiertoChange(false);
    } catch {
      setError('No se pudo registrar el consentimiento. Reintenta la operación.');
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente && enviando.current) return;
        onAbiertoChange(siguiente);
      }}
      title="Registrar consentimiento"
      description="Registra la finalidad y la versión del texto firmado. Estos metadatos no sustituyen la obtención del consentimiento legal."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary" disabled={guardando}>
              Cancelar
            </Button>
          </DialogClose>
          <Button onClick={() => void registrar()} loading={guardando}>
            {guardando ? 'Registrando…' : 'Registrar consentimiento'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Finalidad" required>
          <Select
            value={baseLegal}
            onChange={(evento) => setBaseLegal(evento.currentTarget.value)}
            disabled={guardando}
          >
            {Object.entries(FINALIDADES).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Versión del texto firmado" required error={errorVersion ?? undefined}>
          <Input
            value={version}
            onChange={(evento) => {
              setVersion(evento.currentTarget.value);
              setErrorVersion(null);
            }}
            disabled={guardando}
            maxLength={32}
            autoComplete="off"
          />
        </Field>
        {error ? (
          <Callout tone="danger" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
