import { Link } from 'react-router-dom';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button, Select } from '../../../design-system';
import { ResultadoNodulo } from '../ResultadoNodulo';
import { ResultadoConclusion } from '../resultados/ResultadoConclusion';
import { etiquetaPrediccion, partesFechaHora } from '../resultadosFormato';

interface PanelResultadoWorkspaceProps {
  casoId: string;
  resultado: Inferencia;
  historial: Inferencia[];
  nodulo: NoduloInferencia | null;
  bloqueado: boolean;
  resultadoPrevio: boolean;
  contextoResultado: string | undefined;
  onSeleccionarHistorial: (id: string) => void;
  onSeleccionarIndice: (indice: number) => void;
  onRegistrada: () => void;
}

/**
 * Análisis seleccionado del espacio clínico, su historial y la conclusión médica.
 *
 * Cuándo usarlo: dentro del panel derecho del workspace cuando hay un
 * resultado verificable para la ecografía elegida.
 * Cuándo no usarlo: sin resultado, o mientras la consulta de resultados falla;
 * en esos casos el workspace muestra el resumen o el error.
 * Anatomía: selector de historial opcional, aviso de análisis en curso,
 * resultado del nódulo, enlace al informe y bloque de conclusión.
 * Accesibilidad: el selector conserva etiqueta y foco; el aviso es un estado
 * textual, no depende solo del color.
 * Responsive: una sola columna; los controles se apilan sin desbordar.
 */
export function PanelResultadoWorkspace({
  casoId,
  resultado,
  historial,
  nodulo,
  bloqueado,
  resultadoPrevio,
  contextoResultado,
  onSeleccionarHistorial,
  onSeleccionarIndice,
  onRegistrada,
}: PanelResultadoWorkspaceProps) {
  return (
    <>
      {historial.length > 1 ? (
        <div className="rounded-card border border-border bg-surface p-3">
          <label htmlFor="workspace-analisis" className="mb-1 block text-small font-medium">
            Historial de análisis ({historial.length})
          </label>
          <Select
            id="workspace-analisis"
            value={resultado.id}
            disabled={bloqueado}
            onChange={(evento) => onSeleccionarHistorial(evento.currentTarget.value)}
          >
            {historial.map((fila) => (
              <option key={fila.id} value={fila.id}>
                {partesFechaHora(fila.creado_en).completa} · {etiquetaPrediccion(fila.resultado)} ·{' '}
                {fila.modelo.version}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <ResultadoNodulo
        key={resultado.id}
        inferencia={resultado}
        titulo={resultadoPrevio ? 'Resultado anterior de IA' : undefined}
        contexto={contextoResultado}
        nodulo={nodulo}
        indiceSeleccionado={nodulo?.indice ?? null}
        onSeleccionarIndice={onSeleccionarIndice}
      />
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link to={`/medico/casos/${casoId}?tab=resultados&inferencia=${resultado.id}`}>
          Ver informe e historial del caso
        </Link>
      </Button>
      <ResultadoConclusion
        inferencia={resultado}
        casoId={casoId}
        onRegistrada={onRegistrada}
        contexto={resultadoPrevio ? 'Corresponde al análisis anterior mostrado arriba.' : undefined}
      />
    </>
  );
}
