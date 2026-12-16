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
        <dt>Puntuación de clase benigna</dt>
        <dd>{formatearPuntuacion(benigno)}</dd>
      </div>
      <div>
        <dt>Puntuación de clase maligna</dt>
        <dd>{formatearPuntuacion(maligno)}</dd>
      </div>
    </dl>
  );
}
