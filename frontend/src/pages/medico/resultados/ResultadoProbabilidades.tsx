import { esProbabilidadValida, formatearProbabilidad } from '../resultadosFormato';

interface BarraProbabilidadProps {
  etiqueta: string;
  valor: number | null;
}

function BarraProbabilidad({ etiqueta, valor }: BarraProbabilidadProps) {
  const valida = esProbabilidadValida(valor);
  const texto = formatearProbabilidad(valor);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{etiqueta}</span>
        <span className="font-medium tabular-nums text-foreground">{texto}</span>
      </div>
      {valida ? (
        <meter
          className="resultado-medidor"
          min={0}
          max={1}
          value={valor}
          aria-label={`${etiqueta}: ${texto}`}
        />
      ) : (
        <span className="resultado-medidor-vacio" aria-hidden="true" />
      )}
    </div>
  );
}

interface ResultadoProbabilidadesProps {
  benigno: number | null;
  maligno: number | null;
}

/** Probabilidades por separado; los valores inválidos no se representan con barras. */
export function ResultadoProbabilidades({ benigno, maligno }: ResultadoProbabilidadesProps) {
  return (
    <div className="flex flex-col gap-3">
      <BarraProbabilidad etiqueta="Probabilidad benigno" valor={benigno} />
      <BarraProbabilidad etiqueta="Probabilidad maligno" valor={maligno} />
    </div>
  );
}
