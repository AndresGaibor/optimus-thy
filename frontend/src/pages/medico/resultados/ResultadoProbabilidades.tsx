import { formatearPuntuacion } from './resultadoPuntuaciones';

interface ResultadoProbabilidadesProps {
  benigno: number | null;
  maligno: number | null;
}

/** Puntuaciones de clasificación informadas; no son riesgo clínico ni se recalculan. */
export function ResultadoProbabilidades({ benigno, maligno }: ResultadoProbabilidadesProps) {
  return (
    <dl className="resultado-puntuaciones">
      <div>
        <dt>Clase benigno:</dt>
        <dd>{formatearPuntuacion(benigno)}</dd>
      </div>
      <div>
        <dt>Clase maligno:</dt>
        <dd>{formatearPuntuacion(maligno)}</dd>
      </div>
    </dl>
  );
}
