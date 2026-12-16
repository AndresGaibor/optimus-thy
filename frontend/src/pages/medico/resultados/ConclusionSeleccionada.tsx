import { useCallback, useState } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { Inferencia } from '../../../api/resultados';
import { Badge, Button, Callout, Spinner } from '../../../design-system';
import { useSesionOpcional } from '../../../session/SessionContext';
import { ConclusionMedica } from '../ConclusionMedica';
import { textoDecisionResultado, type ContextoClinicoConclusion } from '../conclusion/compartidos';
import { partesFechaHora } from '../resultadosFormato';
import { useConclusionMedica } from './useConclusionMedica';

export interface ResultadoConclusionProps {
  inferencia: Inferencia;
  casoId: string;
  contexto?: string | undefined;
  bloqueado?: boolean;
  contextoVerificado?: boolean;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  /** Permite lectura autorizada independiente del permiso de escritura. */
  puedeEscribir?: boolean;
  /** Refresca el listado del caso tras confirmar la persistencia. */
  onRegistrada?: (() => void | Promise<void>) | undefined;
}

export interface ConclusionSeleccionadaProps extends ResultadoConclusionProps {
  inciertoInicial: boolean;
  marcarIncierto: (caso: string, inferenciaId: string, valor: boolean) => void;
  reintentoUsadoInicial: boolean;
  onReintentoIncierto: () => void;
}

/** Panel de conclusión del resultado seleccionado, aislado por inferencia y caso. */
export function ConclusionSeleccionada({
  inferencia,
  casoId,
  contexto,
  bloqueado = false,
  contextoVerificado = true,
  contextoClinico,
  puedeEscribir = false,
  onRegistrada,
  inciertoInicial,
  marcarIncierto,
  reintentoUsadoInicial,
  onReintentoIncierto,
}: ConclusionSeleccionadaProps) {
  const { decision, cargando, error, errorAcceso, recargar, actualizar } = useConclusionMedica(
    casoId,
    inferencia.id,
  );
  const sesion = useSesionOpcional();
  const [abierta, setAbierta] = useState(false);
  const [inicial, setInicial] = useState<DecisionRegistrada | null>(null);
  const [aviso, setAviso] = useState(false);
  const puedeLeer = !bloqueado && contextoVerificado && !cargando && !error;
  const puedeRegistrar = puedeLeer && puedeEscribir;
  const abrir = useCallback(
    (valorInicial: DecisionRegistrada | null) => {
      if (!puedeLeer || (valorInicial === null && !puedeRegistrar)) return;
      setInicial(valorInicial);
      setAbierta(true);
    },
    [puedeLeer, puedeRegistrar],
  );

  const alCerrar = useCallback(
    (siguiente: boolean) => {
      if (siguiente) return;
      setAbierta(false);
      if (decision === null) void recargar();
    },
    [decision, recargar],
  );

  const revision = cargando
    ? { texto: 'Sin verificar', tono: 'neutral' as const }
    : error
      ? { texto: 'Sin verificar', tono: 'neutral' as const }
      : decision
        ? { texto: 'Registrada', tono: 'success' as const }
        : { texto: 'Pendiente de revisión', tono: 'warning' as const };
  const observaciones = decision?.observaciones?.trim() ?? '';

  return (
    <section
      aria-labelledby="conclusion-medica"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="conclusion-medica" className="text-title font-semibold text-foreground">
            Conclusión médica
          </h3>
          <Badge tone={revision.tono}>{revision.texto}</Badge>
        </div>
        {decision ? (
          <Button variant="outline" size="sm" disabled={!puedeLeer} onClick={() => abrir(decision)}>
            Ver conclusión
          </Button>
        ) : null}
      </div>

      {contexto ? <p className="text-small text-muted-foreground">{contexto}</p> : null}
      {!contextoVerificado ? (
        <Callout tone="danger" title="No se pudo verificar el contexto clínico." role="alert">
          Confirma el caso y la inferencia antes de registrar una conclusión.
        </Callout>
      ) : bloqueado ? (
        <Callout tone="warning" title="Conclusión bloqueada" role="status">
          La correlación clínica aún no está confirmada.
        </Callout>
      ) : null}

      {aviso ? (
        <Callout tone="success" title="Conclusión registrada" role="status">
          La conclusión quedó guardada.
        </Callout>
      ) : null}

      {cargando ? (
        <div className="flex justify-center p-2">
          <Spinner size="lg" label="Consultando la conclusión" />
        </div>
      ) : error ? (
        <Callout tone="danger" title="No se pudo consultar la conclusión" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {errorAcceso === 403
                ? 'No tienes permiso para realizar esta acción'
                : errorAcceso === 401
                  ? 'Tu sesión ha expirado.'
                  : 'No se pudo comprobar si esta inferencia ya tiene una conclusión.'}
            </span>
            {errorAcceso === null ? (
              <Button variant="secondary" size="sm" onClick={recargar}>
                Reintentar
              </Button>
            ) : null}
          </div>
        </Callout>
      ) : decision ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-foreground">
            <span className="font-medium">{textoDecisionResultado(decision.decision)}</span>
          </p>
          <p className="text-small text-muted-foreground">
            Registrada el {partesFechaHora(decision.creado_en).completa}
          </p>
          {observaciones ? (
            <p className="whitespace-pre-wrap text-sm text-foreground">{observaciones}</p>
          ) : null}
        </div>
      ) : puedeEscribir ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Registra tu criterio clínico de forma independiente de la IA.
          </p>
          <div>
            <Button disabled={!puedeRegistrar} onClick={() => abrir(null)}>
              Registrar conclusión
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No tienes permiso para registrar conclusiones; la lectura autorizada sigue disponible.
        </p>
      )}

      <ConclusionMedica
        abierta={abierta}
        bloqueado={bloqueado}
        contextoVerificado={contextoVerificado}
        contextoClinico={contextoClinico}
        puedeEscribir={puedeEscribir}
        onAbiertaChange={alCerrar}
        inferencia={{ ...inferencia, caso_id: casoId }}
        decisionInicial={inicial}
        inciertoInicial={inciertoInicial}
        reintentoUsadoInicial={reintentoUsadoInicial}
        onReintentoIncierto={onReintentoIncierto}
        onIncierto={marcarIncierto}
        onRegistrada={(registrada) => {
          actualizar(registrada);
          marcarIncierto(casoId, inferencia.id, false);
          const usuarioActual = sesion?.usuario?.id;
          if (usuarioActual && registrada.autor.id === usuarioActual) setAviso(true);
          void onRegistrada?.();
        }}
      />
    </section>
  );
}
