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
import { FINALIDADES } from './casoUtils';
import {
  useConsentimientoDialog,
  type IncertidumbreConsentimiento,
} from './useConsentimientoDialog';

export type { IncertidumbreConsentimiento };

interface ConsentimientoDialogProps {
  abierto: boolean;
  casoId: string;
  onAbiertoChange: (abierto: boolean) => void;
  onRegistrado: () => void | Promise<void>;
  /** Incertidumbre conservada por el contenedor al cerrar y reabrir el diálogo. */
  incertidumbre?: IncertidumbreConsentimiento | null;
  onIncertidumbre?: (datos: IncertidumbreConsentimiento | null) => void;
}

/** Registro de evidencia aportada; no sustituye la obtención legal del consentimiento. */
export function ConsentimientoDialog({
  abierto,
  casoId,
  onAbiertoChange,
  onRegistrado,
  incertidumbre = null,
  onIncertidumbre,
}: ConsentimientoDialogProps) {
  const estado = useConsentimientoDialog({
    abierto,
    casoId,
    onAbiertoChange,
    onRegistrado,
    incertidumbre,
    onIncertidumbre,
  });
  const {
    baseLegal,
    version,
    confirmacion,
    errorFinalidad,
    errorVersion,
    errorConfirmacion,
    error,
    guardando,
    registrado,
    incierto,
    puedeReintentar,
  } = estado;
  const estadoTerminal = registrado || incierto;

  const pie = incierto ? (
    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <DialogClose asChild>
        <Button variant="secondary" disabled={guardando}>
          Cerrar
        </Button>
      </DialogClose>
      {puedeReintentar ? (
        <Button variant="secondary" disabled={guardando} onClick={estado.reintentar}>
          Reintentar registro
        </Button>
      ) : null}
      <Button
        variant="secondary"
        loading={guardando}
        onClick={() => void estado.actualizarEstadoIncierto()}
      >
        Actualizar estado
      </Button>
    </div>
  ) : estadoTerminal ? (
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
      <Button onClick={() => void estado.registrar()} loading={guardando}>
        {guardando ? 'Registrando…' : 'Registrar consentimiento'}
      </Button>
    </div>
  );

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente && guardando) return;
        onAbiertoChange(siguiente);
      }}
      title="Registrar consentimiento"
      description="Este registro documenta evidencia aportada; no es una firma electrónica ni captura el consentimiento legal."
      footer={pie}
    >
      <div className="flex flex-col gap-4">
        <Field label="Finalidad" required error={errorFinalidad ?? undefined}>
          <Select
            value={baseLegal}
            onChange={(evento) => {
              estado.setBaseLegal(evento.currentTarget.value);
              estado.setErrorFinalidad(null);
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
              estado.setVersion(evento.currentTarget.value);
              estado.setErrorVersion(null);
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
              estado.setConfirmacion(evento.currentTarget.checked);
              estado.setErrorConfirmacion(null);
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
