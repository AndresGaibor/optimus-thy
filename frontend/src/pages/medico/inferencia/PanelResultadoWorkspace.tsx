import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Badge, Button, Select } from '../../../design-system';
import { ResultadoNodulo } from '../ResultadoNodulo';
import { ResultadoConclusion } from '../resultados/ResultadoConclusion';
import type { ContextoClinicoConclusion } from '../conclusion/compartidos';
import { idCorto, partesFechaHora } from '../resultadosFormato';

interface PanelResultadoWorkspaceProps {
  casoId: string;
  resultado: Inferencia;
  historial: Inferencia[];
  nodulo: NoduloInferencia | null;
  bloqueado: boolean;
  contextoVerificado: boolean;
  resultadoPrevio: boolean;
  contextoResultado: string | undefined;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  accionNuevoAnalisis?: ReactNode;
  recursoOriginalDisponible?: boolean | undefined;
  onSeleccionarHistorial: (id: string) => void;
  onSeleccionarIndice: (indice: number) => void;
  onRegistrada: () => void;
}

/**
 * Panel único «Resultado de IA» y panel «Conclusión médica» del workspace clínico.
 *
 * Cuándo usarlo: dentro del panel derecho cuando hay un resultado correlacionado para la ecografía.
 * Cuándo no usarlo: sin resultado, o mientras la consulta de resultados falla.
 * Anatomía: cabecera con estado y Nuevo análisis, fecha/modelo, historial opcional, inspector
 * clínico plano, enlace al informe con detalles técnicos y panel de conclusión independiente.
 * Accesibilidad: títulos jerárquicos, selector etiquetado, enlace real y foco visible.
 * Responsive: una sola columna; cabecera, historial y acciones se envuelven sin desbordar.
 */
export function PanelResultadoWorkspace({
  casoId,
  resultado,
  historial,
  nodulo,
  bloqueado,
  contextoVerificado,
  resultadoPrevio,
  contextoResultado,
  contextoClinico,
  accionNuevoAnalisis,
  recursoOriginalDisponible,
  onSeleccionarHistorial,
  onSeleccionarIndice,
  onRegistrada,
}: PanelResultadoWorkspaceProps) {
  const conteoFechas = new Map<string, number>();
  for (const fila of historial) {
    conteoFechas.set(fila.creado_en, (conteoFechas.get(fila.creado_en) ?? 0) + 1);
  }
  const fechasValidas = historial.every((fila) => !Number.isNaN(Date.parse(fila.creado_en)));
  const ordenVerificado =
    fechasValidas && new Set(historial.map((fila) => fila.creado_en)).size === historial.length;
  const maxFecha = fechasValidas
    ? Math.max(...historial.map((fila) => Date.parse(fila.creado_en)))
    : null;
  const masRecienteId =
    ordenVerificado && maxFecha !== null
      ? (historial.find((fila) => Date.parse(fila.creado_en) === maxFecha)?.id ?? null)
      : null;
  const fechaResultado = partesFechaHora(resultado.creado_en).completa;

  return (
    <>
      <section
        aria-labelledby="panel-resultado-ia"
        className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="panel-resultado-ia" className="text-title font-semibold text-foreground">
                Resultado de IA
              </h2>
              <Badge tone="neutral">{resultadoPrevio ? 'Análisis anterior' : 'Completado'}</Badge>
            </div>
            <p className="text-small text-muted-foreground">
              {fechaResultado} · {resultado.modelo.nombre} {resultado.modelo.version}
            </p>
          </div>
          {accionNuevoAnalisis ? <div className="shrink-0">{accionNuevoAnalisis}</div> : null}
        </div>

        {historial.length > 1 ? (
          <div className="flex flex-col gap-1">
            <label htmlFor="workspace-analisis" className="text-small font-medium text-foreground">
              Historial de análisis
            </label>
            <Select
              id="workspace-analisis"
              value={resultado.id}
              onChange={(evento) => onSeleccionarHistorial(evento.currentTarget.value)}
            >
              {historial.map((fila) => {
                const desambiguar = (conteoFechas.get(fila.creado_en) ?? 0) > 1;
                const etiqueta = [
                  partesFechaHora(fila.creado_en).completa,
                  `${fila.modelo.nombre} ${fila.modelo.version}`,
                  fila.id === masRecienteId ? 'Más reciente' : null,
                  desambiguar ? (fila.id.length <= 12 ? fila.id : idCorto(fila.id)) : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <option key={fila.id} value={fila.id}>
                    {etiqueta}
                  </option>
                );
              })}
            </Select>
          </div>
        ) : null}

        <ResultadoNodulo
          key={resultado.id}
          inferencia={resultado}
          contexto={contextoResultado}
          nodulo={nodulo}
          indiceSeleccionado={nodulo?.indice ?? null}
          onSeleccionarIndice={onSeleccionarIndice}
          variante="plano"
          mostrarTitulo={false}
          mostrarFecha={false}
          casoId={casoId}
          recursoOriginalDisponible={recursoOriginalDisponible}
          accionDetalle={
            <Button asChild variant="link" size="sm" className="h-8 px-0">
              <Link
                className="underline underline-offset-2"
                to={`/medico/casos/${casoId}?tab=resultados&inferencia=${resultado.id}`}
              >
                Ver informe e historial
              </Link>
            </Button>
          }
        />
      </section>
      <ResultadoConclusion
        inferencia={resultado}
        casoId={casoId}
        onRegistrada={onRegistrada}
        bloqueado={bloqueado || !contextoVerificado}
        contextoVerificado={contextoVerificado}
        contextoClinico={contextoClinico}
      />
    </>
  );
}
