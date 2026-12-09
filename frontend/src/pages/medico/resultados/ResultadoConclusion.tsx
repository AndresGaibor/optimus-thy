import { useCallback, useState } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { Inferencia } from '../../../api/resultados';
import { Badge, Button, Callout, Spinner } from '../../../design-system';
import { ConclusionMedica } from '../ConclusionMedica';
import { CATEGORIAS } from '../conclusion/compartidos';
import { partesFechaHora } from '../resultadosFormato';
import { useConclusionMedica } from './useConclusionMedica';

interface ResultadoConclusionProps {
  inferencia: Inferencia;
  casoId: string;
  contexto?: string | undefined;
  /** Refresca el listado del caso tras confirmar la persistencia. */
  onRegistrada?: (() => void | Promise<void>) | undefined;
}

/**
 * Superficie independiente para la conclusión médica de la inferencia.
 *
 * Conserva en memoria el estado incierto por caso e inferencia para que el
 * diálogo consulte la decisión real al reabrir. Si se abandona la página, ese
 * estado se pierde y solo el servidor puede resolverlo.
 */
export function ResultadoConclusion(props: ResultadoConclusionProps) {
  const [inciertos, setInciertos] = useState<Set<string>>(() => new Set());

  const marcarIncierto = useCallback((caso: string, inferenciaId: string, valor: boolean) => {
    const clave = `${caso}::${inferenciaId}`;
    setInciertos((anterior) => {
      if (anterior.has(clave) === valor) return anterior;
      const siguiente = new Set(anterior);
      if (valor) siguiente.add(clave);
      else siguiente.delete(clave);
      return siguiente;
    });
  }, []);

  const clave = `${props.casoId}::${props.inferencia.id}`;
  return (
    <ConclusionSeleccionada
      key={clave}
      {...props}
      inciertoInicial={inciertos.has(clave)}
      marcarIncierto={marcarIncierto}
    />
  );
}

interface ConclusionSeleccionadaProps extends ResultadoConclusionProps {
  inciertoInicial: boolean;
  marcarIncierto: (caso: string, inferenciaId: string, valor: boolean) => void;
}

/** Reinicia la consulta y el diálogo al cambiar de inferencia; conserva la incertidumbre en el padre. */
function ConclusionSeleccionada({
  inferencia,
  casoId,
  contexto,
  onRegistrada,
  inciertoInicial,
  marcarIncierto,
}: ConclusionSeleccionadaProps) {
  const { decision, cargando, error, recargar, actualizar } = useConclusionMedica(
    casoId,
    inferencia.id,
  );
  const [abierta, setAbierta] = useState(false);
  const [inicial, setInicial] = useState<DecisionRegistrada | null>(null);
  const [aviso, setAviso] = useState(false);
  const abrir = useCallback((valorInicial: DecisionRegistrada | null) => {
    setInicial(valorInicial);
    setAbierta(true);
  }, []);

  const alCerrar = useCallback(
    (siguiente: boolean) => {
      if (siguiente) return;
      setAbierta(false);
      if (decision === null) void recargar();
    },
    [decision, recargar],
  );

  const revision = cargando
    ? { texto: 'Revisión: consultando…', tono: 'neutral' as const }
    : error
      ? { texto: 'Revisión sin verificar', tono: 'neutral' as const }
      : decision
        ? { texto: 'Revisado', tono: 'success' as const }
        : { texto: 'Revisión pendiente', tono: 'warning' as const };

  return (
    <section
      aria-labelledby="conclusion-medica"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="conclusion-medica" className="text-lg font-semibold text-foreground">
              Conclusión médica
            </h3>
            <Badge tone={revision.tono}>{revision.texto}</Badge>
          </div>
        </div>
        {decision ? (
          <Button variant="outline" size="sm" onClick={() => abrir(decision)}>
            Ver conclusión
          </Button>
        ) : null}
      </div>

      {contexto ? <p className="text-small text-muted-foreground">{contexto}</p> : null}

      {aviso ? (
        <Callout tone="success" title="Conclusión registrada" role="status">
          La conclusión quedó guardada sin modificar la predicción original.
        </Callout>
      ) : null}

      {cargando ? (
        <div className="flex justify-center p-4">
          <Spinner size="lg" label="Consultando la conclusión" />
        </div>
      ) : error ? (
        <Callout tone="danger" title="No se pudo consultar la conclusión" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>No se pudo comprobar si esta inferencia ya tiene una conclusión.</span>
            <Button variant="secondary" size="sm" onClick={recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : decision ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {CATEGORIAS.find((opcion) => opcion.valor === decision.decision)?.etiqueta ??
                decision.decision}
            </Badge>
            <span className="text-small text-muted-foreground">
              {partesFechaHora(decision.creado_en).completa}
            </span>
          </div>
          <p className="whitespace-pre-wrap text-sm text-foreground">{decision.observaciones}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Registra tu criterio clínico de forma independiente del modelo.
          </p>
          <div>
            <Button onClick={() => abrir(null)}>Registrar conclusión</Button>
          </div>
        </div>
      )}

      {abierta ? (
        <ConclusionMedica
          abierta
          onAbiertaChange={alCerrar}
          inferencia={{ ...inferencia, caso_id: casoId }}
          decisionInicial={inicial}
          inciertoInicial={inciertoInicial}
          onIncierto={marcarIncierto}
          onRegistrada={(registrada) => {
            actualizar(registrada);
            marcarIncierto(casoId, inferencia.id, false);
            setAviso(true);
            void onRegistrada?.();
          }}
        />
      ) : null}
    </section>
  );
}
