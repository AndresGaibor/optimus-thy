import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Badge, Button, Select } from '../../../design-system';
import { ResultadoNodulo } from '../ResultadoNodulo';
import { ResultadoConclusion } from '../resultados/ResultadoConclusion';
import type { ContextoClinicoConclusion } from '../conclusion/compartidos';
import { partesFechaHora } from '../resultadosFormato';
import { etiquetasHistorial } from './historialEtiquetas';

interface PanelResultadoWorkspaceProps {
  casoId: string;
  resultado: Inferencia;
  historial: Inferencia[];
  nodulo: NoduloInferencia | null;
  bloqueado: boolean;
  puedeEscribir?: boolean;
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
  puedeEscribir = false,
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
  const { etiquetas, masRecienteId } = etiquetasHistorial(historial);
  const fechaResultado = partesFechaHora(resultado.creado_en).completa;
  const etiquetaSeleccionada = etiquetas.get(resultado.id) ?? fechaResultado;

  return (
    <>
      <section
        aria-labelledby="panel-resultado-ia"
        className="flex min-w-0 flex-col gap-2 rounded-card border border-border bg-surface px-3 py-2"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="panel-resultado-ia" className="text-title font-semibold text-foreground">
              Resultado de IA
            </h2>
            <Badge tone="neutral">
              {resultadoPrevio ? 'Análisis anterior' : 'Análisis completado'}
            </Badge>
          </div>
          <p className="text-small text-muted-foreground">
            {fechaResultado} · {resultado.modelo.nombre} {resultado.modelo.version}
          </p>
        </div>

        {historial.length > 1 ? (
          <div className="flex flex-col gap-1">
            <label htmlFor="workspace-analisis" className="sr-only">
              Historial de análisis
            </label>
            <Select
              id="workspace-analisis"
              className="resultado-historial-selector"
              value={resultado.id}
              title={etiquetaSeleccionada}
              onChange={(evento) => onSeleccionarHistorial(evento.currentTarget.value)}
            >
              {historial.map((fila) => {
                const completa = etiquetas.get(fila.id) ?? partesFechaHora(fila.creado_en).completa;
                const base = completa.replace(
                  ` · ${fila.modelo.nombre} ${fila.modelo.version}`,
                  '',
                );
                const etiqueta = [base, fila.id === masRecienteId ? 'Más reciente' : null]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <option key={fila.id} value={fila.id} title={completa}>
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
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {accionNuevoAnalisis}
              <Button asChild variant="link" size="sm" className="h-8 px-0">
                <Link
                  className="underline underline-offset-2"
                  to={`/medico/casos/${casoId}?tab=resultados&inferencia=${resultado.id}`}
                >
                  Ver informe e historial
                </Link>
              </Button>
            </div>
          }
        />
      </section>
      <ResultadoConclusion
        inferencia={resultado}
        casoId={casoId}
        onRegistrada={onRegistrada}
        bloqueado={bloqueado || !contextoVerificado}
        puedeEscribir={puedeEscribir}
        contextoVerificado={contextoVerificado}
        contextoClinico={contextoClinico}
      />
    </>
  );
}
