import { useEffect, useState } from 'react';
import { consultarDecision } from '../../api/decisiones';
import type { Inferencia } from '../../api/resultados';

/** Estado de revisión médica de una inferencia; nunca se deduce del resultado del modelo. */
export type EstadoRevision = 'revisado' | 'pendiente' | 'sin_verificar';

/**
 * Consulta la decisión de cada inferencia visible del caso.
 *
 * Una consulta fallida se informa como «sin verificar»: no se presenta un resultado
 * del modelo como revisado ni como pendiente cuando el servidor no lo confirmó.
 */
export function useRevisionResultados(
  casoId: string,
  resultados: Inferencia[],
  claveRefresco: string,
): Record<string, EstadoRevision> {
  const [estados, setEstados] = useState<Record<string, EstadoRevision>>({});
  const ids = resultados.map((resultado) => resultado.id).join('|');

  useEffect(() => {
    if (casoId === '' || ids === '') {
      setEstados({});
      return;
    }
    let activo = true;
    const lista = resultados;
    setEstados((previos) => {
      const siguientes: Record<string, EstadoRevision> = {};
      for (const resultado of lista) {
        siguientes[resultado.id] = previos[resultado.id] ?? 'sin_verificar';
      }
      return siguientes;
    });
    void Promise.all(
      lista.map(async (resultado) => {
        try {
          const decision = await consultarDecision(casoId, resultado.id);
          return [resultado.id, decision ? 'revisado' : 'pendiente'] as const;
        } catch {
          return [resultado.id, 'sin_verificar'] as const;
        }
      }),
    ).then((pares) => {
      if (activo) setEstados(Object.fromEntries(pares));
    });
    return () => {
      activo = false;
    };
    // `ids` identifica la lista completa; los objetos cambian de referencia sin cambiar el contenido.
    // `claveRefresco` renueva el estado al volver a las pestañas del caso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casoId, ids, claveRefresco]);

  return estados;
}
