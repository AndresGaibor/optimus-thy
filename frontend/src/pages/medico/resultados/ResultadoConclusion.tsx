import { useCallback, useState } from 'react';
import { ConclusionSeleccionada, type ResultadoConclusionProps } from './ConclusionSeleccionada';

export type { ResultadoConclusionProps };

/**
 * Panel «Conclusión médica» del resultado seleccionado.
 *
 * Cuándo usarlo: dentro del workspace clínico o de resultados del caso, cuando hay una inferencia.
 * Cuándo no usarlo: sin inferencia verificable o para editar la predicción original.
 * Anatomía: estado, decisión/fecha/observaciones o llamada a registrar, y diálogo de conclusión.
 * Accesibilidad: estados textuales, una sola acción principal y botones con foco visible.
 * Responsive: una columna; acciones y textos se envuelven sin desbordar.
 */
export function ResultadoConclusion(props: ResultadoConclusionProps) {
  const [inciertos, setInciertos] = useState<Set<string>>(() => new Set());
  const [reintentosUsados, setReintentosUsados] = useState<Set<string>>(() => new Set());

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
  const marcarReintento = useCallback((clave: string) => {
    setReintentosUsados((anteriores) =>
      anteriores.has(clave) ? anteriores : new Set(anteriores).add(clave),
    );
  }, []);

  const clave = `${props.casoId}::${props.inferencia.id}`;
  return (
    <ConclusionSeleccionada
      key={clave}
      {...props}
      inciertoInicial={inciertos.has(clave)}
      marcarIncierto={marcarIncierto}
      reintentoUsadoInicial={reintentosUsados.has(clave)}
      onReintentoIncierto={() => marcarReintento(clave)}
    />
  );
}
