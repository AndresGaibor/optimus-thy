import { useEffect, useState } from 'react';
import { listarModelosInvestigacion, type ModeloMetricas } from '../../../api/metricas';

/** Modelos disponibles para los filtros; un fallo no bloquea el listado principal. */
export function useModelosInvestigacion(): ModeloMetricas[] {
  const [modelos, setModelos] = useState<ModeloMetricas[]>([]);

  useEffect(() => {
    let vigente = true;
    listarModelosInvestigacion()
      .then((datos) => {
        if (vigente) setModelos(datos);
      })
      .catch(() => {
        if (vigente) setModelos([]);
      });
    return () => {
      vigente = false;
    };
  }, []);

  return modelos;
}
