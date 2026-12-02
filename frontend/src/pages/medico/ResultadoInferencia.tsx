import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { ResultadoArtefactos } from './resultados/ResultadoArtefactos';
import { ResultadoConclusion } from './resultados/ResultadoConclusion';
import { ResultadoNodulo } from './ResultadoNodulo';

interface ResultadoInferenciaProps {
  inferencia: Inferencia;
  casoId: string;
  imagen?: ImagenCaso | undefined;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
}

/** Resultado clínico completo: recursos, inspector por nódulo y conclusión médica. */
export function ResultadoInferencia({
  inferencia,
  casoId,
  imagen,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadoInferenciaProps) {
  const [indice, setIndice] = useState<number | null>(inferencia.nodulos[0]?.indice ?? null);

  useEffect(() => {
    setIndice((actual) =>
      actual !== null && inferencia.nodulos.some((nodulo) => nodulo.indice === actual)
        ? actual
        : (inferencia.nodulos[0]?.indice ?? null),
    );
  }, [inferencia.id, inferencia.nodulos]);

  const nodulo = inferencia.nodulos.find((item) => item.indice === indice) ?? null;

  return (
    <div className="flex flex-col gap-4">
      {imagen ? (
        <p className="text-small text-muted-foreground">
          Ecografía {imagen.id.slice(0, 8)} · {imagen.formato.toUpperCase()} · {imagen.ancho} ×{' '}
          {imagen.alto} px
        </p>
      ) : null}
      <div className="resultado-revision">
        <div className="resultado-arte-col">
          <ResultadoArtefactos
            inferencia={inferencia}
            imagen={imagen}
            nodulo={nodulo}
            onRefrescar={onRefrescar}
            onRefrescarImagenes={onRefrescarImagenes}
          />
        </div>
        <ResultadoNodulo
          inferencia={inferencia}
          nodulo={nodulo}
          indiceSeleccionado={indice}
          onSeleccionarIndice={setIndice}
        />
      </div>
      <ResultadoConclusion inferencia={inferencia} casoId={casoId} />
    </div>
  );
}
