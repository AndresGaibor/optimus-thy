import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Callout,
  Checkbox,
  Dialog,
  DialogClose,
  Field,
  Input,
  Select,
} from '../../design-system';
import { crearConsentimiento, ErrorMutacionConsentimiento } from '../../api/consentimientos';
import { FINALIDADES } from './casoUtils';

const PATRON_VERSION = /^[A-Za-z0-9._-]+$/;

interface ConsentimientoDialogProps {
  abierto: boolean;
  casoId: string;
  onAbiertoChange: (abierto: boolean) => void;
  onRegistrado: () => void | Promise<void>;
}

/** Registro de evidencia aportada; no sustituye la obtención legal del consentimiento. */
export function ConsentimientoDialog({
  abierto,
  casoId,
  onAbiertoChange,
  onRegistrado,
}: ConsentimientoDialogProps) {
  const [baseLegal, setBaseLegal] = useState('');
  const [version, setVersion] = useState('');
  const [confirmacion, setConfirmacion] = useState(false);
  const [errorFinalidad, setErrorFinalidad] = useState<string | null>(null);
  const [errorVersion, setErrorVersion] = useState<string | null>(null);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [registrado, setRegistrado] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const enviando = useRef(false);
  const estadoTerminal = registrado || incierto;

  useEffect(() => {
    if (!abierto) return;
    setBaseLegal('');
    setVersion('');
    setConfirmacion(false);
    setErrorFinalidad(null);
    setErrorVersion(null);
    setErrorConfirmacion(null);
    setError(null);
    setRegistrado(false);
    setIncierto(false);
  }, [abierto]);

  const registrar = async () => {
    if (enviando.current || estadoTerminal) return;
    const texto = version.trim();
    let valido = true;
    if (!baseLegal) {
      setErrorFinalidad('Selecciona la finalidad aplicable.');
      valido = false;
    }
    if (texto === '' || texto.length > 32 || !PATRON_VERSION.test(texto)) {
      setErrorVersion('Introduce la versión que figura en el documento firmado.');
      valido = false;
    }
    if (!confirmacion) {
      setErrorConfirmacion('Confirma que registras la evidencia del consentimiento.');
      valido = false;
    }
    if (!valido) return;

    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      try {
        await crearConsentimiento(casoId, baseLegal, texto);
      } catch (fallo) {
        const esRechazo = fallo instanceof ErrorMutacionConsentimiento && fallo.tipo === 'rechazo';
        if (!esRechazo) {
          setIncierto(true);
          try {
            await onRegistrado();
            setError(
              'No se pudo confirmar si el consentimiento se registró. Se actualizó la lista; verifica el historial antes de volver a intentarlo.',
            );
          } catch {
            setError(
              'No se pudo confirmar el registro ni actualizar la lista. Cierra y verifica el estado antes de volver a intentarlo.',
            );
          }
        } else {
          setError(
            'No se pudo registrar el consentimiento. Revisa los datos e inténtalo de nuevo.',
          );
        }
        return;
      }

      setRegistrado(true);
      try {
        await onRegistrado();
        onAbiertoChange(false);
      } catch {
        setError(
          'El consentimiento se registró, pero no se pudo actualizar la lista. Cierra y verifica el estado antes de volver a registrarlo.',
        );
      }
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
      description="Este registro documenta evidencia aportada; no es una firma electrónica ni captura el consentimiento legal."
      footer={
        estadoTerminal ? (
          <DialogClose asChild>
            <Button variant="secondary" disabled={guardando}>
              Cerrar
            </Button>
          </DialogClose>
        ) : (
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
        )
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Finalidad" required error={errorFinalidad ?? undefined}>
          <Select
            value={baseLegal}
            onChange={(evento) => {
              setBaseLegal(evento.currentTarget.value);
              setErrorFinalidad(null);
            }}
            disabled={guardando || estadoTerminal}
          >
            <option value="" disabled>
              Selecciona una finalidad
            </option>
            {Object.entries(FINALIDADES).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Versión del texto firmado"
          required
          hint="Introduce la versión que figura en el documento firmado."
          error={errorVersion ?? undefined}
        >
          <Input
            value={version}
            onChange={(evento) => {
              setVersion(evento.currentTarget.value);
              setErrorVersion(null);
            }}
            disabled={guardando || estadoTerminal}
            maxLength={32}
            autoComplete="off"
          />
        </Field>
        <Field
          label="Confirmo que registro la evidencia del consentimiento y que la versión coincide con el documento firmado."
          required
          error={errorConfirmacion ?? undefined}
        >
          <Checkbox
            checked={confirmacion}
            onChange={(evento) => {
              setConfirmacion(evento.currentTarget.checked);
              setErrorConfirmacion(null);
            }}
            disabled={guardando || estadoTerminal}
          />
        </Field>
        {error ? (
          <Callout
            tone={estadoTerminal ? 'warning' : 'danger'}
            role={estadoTerminal ? 'status' : 'alert'}
          >
            {error}
          </Callout>
        ) : null}
      </div>
    </Dialog>
  );
}
