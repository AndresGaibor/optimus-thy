import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { useSesionOpcional } from '../../session/SessionContext';
import { ResultadoArtefactos } from './resultados/ResultadoArtefactos';
import { ResultadoConclusion } from './resultados/ResultadoConclusion';
import { ResultadoNodulo } from './ResultadoNodulo';
import { contextoConclusionDesdeResultado } from './inferencia/contextoConclusion';

interface ResultadoInferenciaProps {
  inferencia: Inferencia;
  casoId: string;
  imagenes?: ImagenCaso[] | undefined;
  pacienteCodigo?: string | undefined;
  casoCodigo?: string | undefined;
  imagen?: ImagenCaso | undefined;
  identificacionEcografia?: { indice: number; total: number } | undefined;
  onNavegarImagen?: ((direccion: -1 | 1) => void) | undefined;
  analisisReferencia?: string | undefined;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
}

/**
 * Resultado clínico completo: hallazgos a la izquierda; inspector por nódulo y
 * conclusión médica a la derecha, sin obligar a desplazarse bajo la imagen.
 */
export function ResultadoInferencia({
  inferencia,
  casoId,
  imagenes,
  pacienteCodigo,
  casoCodigo,
  imagen,
  identificacionEcografia,
  onNavegarImagen,
  analisisReferencia,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadoInferenciaProps) {
  const [indice, setIndice] = useState<number | null>(inferencia.nodulos[0]?.indice ?? null);
  const sesion = useSesionOpcional();
  const puedeEscribir = sesion === null ? true : sesion.permisos.includes('inferencia.ejecutar');

  useEffect(() => {
    setIndice((actual) =>
      actual !== null && inferencia.nodulos.some((nodulo) => nodulo.indice === actual)
        ? actual
        : (inferencia.nodulos[0]?.indice ?? null),
    );
  }, [inferencia.id, inferencia.nodulos]);

  const nodulo = inferencia.nodulos.find((item) => item.indice === indice) ?? null;
  const contextoClinico = contextoConclusionDesdeResultado({
    pacienteCodigo,
    casoCodigo,
    imagenes,
    imagen: imagen ?? null,
    analisisReferencia,
    resultado: inferencia,
  });

  return (
    <div className="resultado-inferencia flex flex-col gap-3">
      <div className="resultado-revision">
        <div className="resultado-arte-col">
          <ResultadoArtefactos
            key={`${inferencia.id}:${imagen?.id ?? ''}`}
            inferencia={inferencia}
            imagen={imagen}
            nodulo={nodulo}
            nodulos={inferencia.nodulos}
            indiceSeleccionado={indice}
            onSeleccionarIndice={setIndice}
            onRefrescar={onRefrescar}
            onRefrescarImagenes={onRefrescarImagenes}
            identificacionEcografia={identificacionEcografia}
            onNavegarImagen={onNavegarImagen}
          />
        </div>
        <div className="resultado-col-der">
          <ResultadoNodulo
            inferencia={inferencia}
            nodulo={nodulo}
            indiceSeleccionado={indice}
            onSeleccionarIndice={setIndice}
            casoId={casoId}
            recursoOriginalDisponible={Boolean(imagen?.url)}
          />
          <ResultadoConclusion
            inferencia={inferencia}
            casoId={casoId}
            contextoClinico={contextoClinico}
            puedeEscribir={puedeEscribir}
            onRegistrada={onRefrescar}
          />
        </div>
      </div>
    </div>
  );
}
