import type { ReactNode } from 'react';
import type { Inferencia, NoduloInferencia } from '../../api/resultados';
import { Callout, Label, Select } from '../../design-system';
import { DetalleTecnico } from './resultados/DetalleTecnico';
import { clasificarResultado, esProbabilidadValida, partesFechaHora } from './resultadosFormato';
import { ResultadoProbabilidades } from './resultados/ResultadoProbabilidades';
import { formatearPuntuacion } from './resultados/resultadoPuntuaciones';

interface ResultadoNoduloProps {
  inferencia: Inferencia;
  titulo?: string | undefined;
  contexto?: string | undefined;
  nodulo: NoduloInferencia | null;
  indiceSeleccionado: number | null;
  onSeleccionarIndice: (indice: number) => void;
  /** `panel` conserva la tarjeta compartida; `plano` se integra en un panel existente. */
  variante?: 'panel' | 'plano';
  mostrarTitulo?: boolean;
  mostrarFecha?: boolean;
  mostrarDetalleTecnico?: boolean;
  casoId?: string | null | undefined;
  accionDetalle?: ReactNode;
  recursoOriginalDisponible?: boolean | undefined;
}

function coincideConNodulo(
  inferencia: Inferencia,
  nodulos: NoduloInferencia[],
  nodulo: NoduloInferencia | null,
): boolean {
  if (nodulos.length !== 1 || nodulo === null) return false;
  if (inferencia.resultado !== nodulo.clase) return false;
  const probabilidadClase =
    nodulo.clase === 'benigno'
      ? nodulo.probabilidad_benigno
      : nodulo.clase === 'maligno'
        ? nodulo.probabilidad_maligno
        : null;
  return (
    esProbabilidadValida(inferencia.confianza) &&
    esProbabilidadValida(probabilidadClase) &&
    inferencia.confianza === probabilidadClase
  );
}

/**
 * Inspector clínico del resultado de la inferencia.
 *
 * Cuándo usarlo: para mostrar clasificación y puntuaciones por nódulo sin interpretar riesgo.
 * Cuándo no usarlo: fuera de un resultado verificado o para editar la predicción.
 * Anatomía: clase global, selector de nódulo, puntuaciones, límites y detalles técnicos opcionales.
 * Accesibilidad: selector con etiqueta, cajas sincronizadas y valores ausentes explícitos.
 * Responsive: una columna, textos y controles sin desbordar en anchos estrechos.
 */
export function ResultadoNodulo({
  inferencia,
  titulo = 'Resultado de IA',
  contexto,
  nodulo,
  indiceSeleccionado,
  onSeleccionarIndice,
  variante = 'panel',
  mostrarTitulo = true,
  mostrarFecha = true,
  mostrarDetalleTecnico = true,
  casoId,
  accionDetalle,
  recursoOriginalDisponible,
}: ResultadoNoduloProps) {
  const resultadoGlobal = clasificarResultado(inferencia.resultado);
  const fecha = partesFechaHora(inferencia.creado_en).completa;
  const nodulos = inferencia.nodulos;
  const duplicado = coincideConNodulo(inferencia, nodulos, nodulo);
  const textoGlobal = resultadoGlobal.texto.replace(/^IA: /, '').replace(/^IA /i, '');
  const claseNodulo = nodulo
    ? clasificarResultado(nodulo.clase).texto.replace(/^IA: /, '').replace(/^IA /i, '')
    : null;
  const contenedor = variante === 'panel' ? 'resultado-inspector' : 'flex min-w-0 flex-col gap-3';
  const TituloPuntuaciones = variante === 'plano' && !mostrarTitulo ? 'h3' : 'h4';
  const contenido = (
    <>
      {mostrarTitulo || mostrarFecha || contexto ? (
        <div className="flex flex-col gap-2">
          {mostrarTitulo ? (
            <h3 id="resultado-clinico" className="text-title font-semibold text-foreground">
              {titulo}
            </h3>
          ) : null}
          {contexto ? <p className="text-small text-muted-foreground">{contexto}</p> : null}
          {mostrarFecha ? <p className="text-small text-muted-foreground">{fecha}</p> : null}
        </div>
      ) : null}

      {duplicado ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-foreground">
            Clasificación de IA: {textoGlobal}
          </span>
          <span className="text-small text-muted-foreground">1 nódulo detectado</span>
        </div>
      ) : nodulos.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base font-semibold text-foreground">
              Clasificación global de IA: {textoGlobal}
            </span>
            <span className="text-small text-muted-foreground">
              {nodulos.length} {nodulos.length === 1 ? 'nódulo detectado' : 'nódulos detectados'}
            </span>
          </div>
          {inferencia.resultado !== 'sin_nodulo' ? (
            <p className="text-small text-muted-foreground">
              Puntuación global (clase informada): {formatearPuntuacion(inferencia.confianza)}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-foreground">
            Clasificación de IA: {textoGlobal}
          </span>
          {inferencia.resultado !== 'sin_nodulo' ? (
            <span className="text-small text-muted-foreground">
              Puntuación global (clase informada): {formatearPuntuacion(inferencia.confianza)}
            </span>
          ) : null}
        </div>
      )}

      {nodulos.length === 0 ? (
        <Callout
          tone="info"
          title={
            inferencia.resultado === 'sin_nodulo'
              ? 'Sin nódulos detectados'
              : 'Sin detalles por nódulo'
          }
        >
          {inferencia.resultado === 'sin_nodulo'
            ? 'La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.'
            : 'La IA no informó detalles por nódulo para esta inferencia.'}
        </Callout>
      ) : (
        <div className="flex flex-col gap-3">
          {nodulos.length > 1 ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="selector-nodulo">Nódulo</Label>
              <Select
                id="selector-nodulo"
                value={indiceSeleccionado === null ? '' : String(indiceSeleccionado)}
                onChange={(evento) => onSeleccionarIndice(Number(evento.currentTarget.value))}
              >
                {nodulos.map((item) => (
                  <option key={item.indice} value={item.indice}>
                    Nódulo {item.indice} ·{' '}
                    {clasificarResultado(item.clase)
                      .texto.replace(/^IA: /, '')
                      .replace(/^IA /i, '')}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          {nodulo ? (
            <>
              {!duplicado ? (
                <p className="text-small text-muted-foreground">
                  Nódulo {nodulo.indice} · clase de IA:{' '}
                  <span className="font-medium text-foreground">{claseNodulo}</span>
                </p>
              ) : null}
              <div className="flex flex-col gap-2">
                <TituloPuntuaciones className="text-sm font-semibold text-foreground">
                  Puntuaciones del nódulo {nodulo.indice}
                </TituloPuntuaciones>
                <ResultadoProbabilidades
                  benigno={nodulo.probabilidad_benigno}
                  maligno={nodulo.probabilidad_maligno}
                />
              </div>
            </>
          ) : null}
        </div>
      )}

      <p className="text-caption text-muted-foreground">
        Estas puntuaciones no representan riesgo clínico ni constituyen un diagnóstico.
      </p>
      {mostrarDetalleTecnico ? (
        <DetalleTecnico
          inferencia={inferencia}
          nodulo={nodulo}
          casoId={casoId}
          accionIzquierda={accionDetalle}
          recursoOriginalDisponible={recursoOriginalDisponible}
        />
      ) : null}
    </>
  );

  if (variante === 'panel') {
    return (
      <aside
        className={contenedor}
        aria-labelledby={mostrarTitulo ? 'resultado-clinico' : undefined}
      >
        {contenido}
      </aside>
    );
  }
  return <div className={contenedor}>{contenido}</div>;
}
