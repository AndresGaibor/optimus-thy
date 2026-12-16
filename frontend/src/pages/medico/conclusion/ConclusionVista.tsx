import { useEffect, useRef } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import { Callout } from '../../../design-system';
import {
  formatearProbabilidad,
  partesFechaHora,
  type ClasificacionResultado,
} from '../resultadosFormato';
import { ContenidoConclusion } from './ContenidoConclusion';
import { IdentificacionConclusion } from './IdentificacionConclusion';
import { PieConclusion } from './PieConclusion';
import type {
  CategoriaConclusion,
  ContextoClinicoConclusion,
  Errores,
  InferenciaResumen,
  Paso,
  ResultadoCorreccion,
} from './compartidos';

interface ConclusionVistaProps {
  abierta: boolean;
  onOpenChange: (abierta: boolean) => void;
  paso: Paso;
  decision: DecisionRegistrada | null;
  conflictoConcurrente: boolean;
  errorConsulta: boolean;
  errorEnvio: boolean;
  errorCodigo: string | null;
  errorAcceso: 401 | 403 | 404 | null;
  incierto: boolean;
  inferencia: InferenciaResumen;
  resultado: ClasificacionResultado;
  etiquetaCategoria: string;
  categoria: CategoriaConclusion | '';
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  errores: Errores;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  avisoCierre: boolean;
  onCategoriaChange: (categoria: CategoriaConclusion | '') => void;
  onResultadoCorregidoChange: (resultado: ResultadoCorreccion | '') => void;
  onNotaChange: (nota: string) => void;
  onConsultar: () => void;
  onVolver: () => void;
  onRevisar: () => void;
  onEnviar: () => void;
  onSeguirEditando: () => void;
  onCerrarSinGuardar: () => void;
  enviando: boolean;
  reintentoDisponible: boolean;
  puedeRegistrar: boolean;
}

/** Panel integrado de conclusión; no usa overlay ni bloquea el visor clínico. */
export function ConclusionVista({
  abierta,
  onOpenChange,
  paso,
  decision,
  conflictoConcurrente,
  errorConsulta,
  errorEnvio,
  errorCodigo,
  errorAcceso,
  incierto,
  inferencia,
  resultado,
  etiquetaCategoria,
  categoria,
  resultadoCorregido,
  nota,
  errores,
  contextoClinico,
  avisoCierre,
  onCategoriaChange,
  onResultadoCorregidoChange,
  onNotaChange,
  onConsultar,
  onVolver,
  onRevisar,
  onEnviar,
  onSeguirEditando,
  onCerrarSinGuardar,
  enviando,
  reintentoDisponible,
  puedeRegistrar,
}: ConclusionVistaProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const visible = abierta && (puedeRegistrar || decision !== null);
  useEffect(() => {
    if (visible) panelRef.current?.focus({ preventScroll: true });
  }, [visible]);
  if (!visible) return null;

  const titulo =
    paso === 'confirmacion'
      ? 'Revisa tu conclusión'
      : paso === 'lectura'
        ? 'Conclusión registrada'
        : paso === 'consulta'
          ? 'Consultando la conclusión'
          : 'Redactar conclusión';
  const descripcion =
    paso === 'confirmacion'
      ? 'Así quedará tu conclusión antes de enviarla.'
      : paso === 'lectura'
        ? 'Ya existe una conclusión para esta inferencia; puedes consultarla, no reenviarla.'
        : paso === 'consulta'
          ? 'Comprobando si la inferencia ya tiene una conclusión registrada.'
          : 'Registra tu criterio clínico. La salida original de IA no se modifica.';
  const detallesTecnicos = [
    {
      etiqueta: 'Puntuación de la clase global',
      valor:
        resultado.codigo === 'sin_nodulo'
          ? 'No aplica (sin nódulo detectado)'
          : formatearProbabilidad(inferencia.confianza),
    },
    {
      etiqueta: 'Fecha del análisis',
      valor: partesFechaHora(inferencia.creado_en).completa,
    },
    {
      etiqueta: 'Modelo y versión',
      valor: `${inferencia.modelo.nombre} ${inferencia.modelo.version}`,
    },
  ];

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className="conclusion-panel"
      aria-labelledby="conclusion-panel-titulo"
      aria-describedby="conclusion-panel-descripcion"
    >
      <header className="conclusion-panel-cabecera">
        <div>
          <h4 id="conclusion-panel-titulo" className="text-title font-semibold text-foreground">
            {titulo}
          </h4>
          <p id="conclusion-panel-descripcion" className="text-small text-muted-foreground">
            {descripcion}
          </p>
        </div>
      </header>
      {avisoCierre ? (
        <Callout tone="warning" title="Cambios sin guardar" role="alert">
          Si cierras ahora se descartará el borrador de esta conclusión. Puedes seguir editando o
          cerrar sin guardar.
        </Callout>
      ) : null}
      <IdentificacionConclusion
        casoId={inferencia.caso_id}
        inferenciaId={inferencia.id}
        imagenId={inferencia.imagen_id}
        contextoClinico={contextoClinico}
        autorId={decision?.autor.id}
        detallesTecnicos={detallesTecnicos}
      />
      {!puedeRegistrar && paso === 'formulario' ? (
        <Callout tone="warning" title="No puedes registrar conclusiones" role="alert">
          No tienes permiso de escritura para registrar una conclusión o el contexto no está
          verificado.
        </Callout>
      ) : null}
      <ContenidoConclusion
        paso={paso}
        puedeRegistrar={puedeRegistrar}
        decision={decision}
        conflictoConcurrente={conflictoConcurrente}
        errorConsulta={errorConsulta}
        errorEnvio={errorEnvio}
        errorCodigo={errorCodigo}
        errorAcceso={errorAcceso}
        incierto={incierto}
        resultado={resultado}
        etiquetaCategoria={etiquetaCategoria}
        categoria={categoria}
        resultadoCorregido={resultadoCorregido}
        nota={nota}
        errores={errores}
        onCategoriaChange={onCategoriaChange}
        onResultadoCorregidoChange={onResultadoCorregidoChange}
        onNotaChange={onNotaChange}
        onConsultar={onConsultar}
      />
      <footer className="conclusion-panel-pie">
        <PieConclusion
          paso={paso}
          enviando={enviando}
          errorEnvio={errorEnvio}
          errorCodigo={errorCodigo}
          errorAcceso={errorAcceso}
          incierto={incierto}
          reintentoDisponible={reintentoDisponible}
          puedeRegistrar={puedeRegistrar}
          avisoCierre={avisoCierre}
          onVolver={onVolver}
          onRevisar={onRevisar}
          onEnviar={onEnviar}
          onSeguirEditando={onSeguirEditando}
          onCerrarSinGuardar={onCerrarSinGuardar}
          onCerrar={() => onOpenChange(false)}
        />
      </footer>
    </section>
  );
}
