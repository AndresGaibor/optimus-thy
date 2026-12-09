import { Check } from 'lucide-react';
import { cn } from '../../../design-system';

type EstadoPaso = 'completado' | 'actual' | 'pendiente';

interface PasoFlujo {
  etiqueta: string;
  estado: EstadoPaso;
}

interface FlujoInferenciaProps {
  tieneImagen: boolean;
  enAnalisis: boolean;
  completado: boolean;
}

const ESTILO: Record<EstadoPaso, string> = {
  completado: 'border-success/40 bg-success/10 text-success',
  actual: 'border-primary/40 bg-selection text-selection-foreground',
  pendiente: 'border-border bg-surface text-muted-foreground',
};

/** Flujo completo de la inferencia: paciente/caso, ecografía, análisis y revisión. */
export function FlujoInferencia({ tieneImagen, enAnalisis, completado }: FlujoInferenciaProps) {
  const pasos: PasoFlujo[] = [
    { etiqueta: 'Paciente y caso', estado: 'completado' },
    { etiqueta: 'Ecografía', estado: tieneImagen ? 'completado' : 'actual' },
    {
      etiqueta: 'Análisis',
      estado: enAnalisis ? 'actual' : completado ? 'completado' : 'pendiente',
    },
    {
      etiqueta: 'Revisión médica',
      estado: completado ? 'actual' : 'pendiente',
    },
  ];

  return (
    <nav aria-label="Flujo de inferencia">
      <ol className="flex flex-wrap items-center gap-2 text-small">
        {pasos.map((paso, indice) => (
          <li
            key={paso.etiqueta}
            aria-current={paso.estado === 'actual' ? 'step' : undefined}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1',
              ESTILO[paso.estado],
            )}
          >
            <span
              aria-hidden="true"
              className="flex size-4 items-center justify-center rounded-full border border-current text-caption font-semibold"
            >
              {paso.estado === 'completado' ? <Check className="size-3" /> : indice + 1}
            </span>
            {paso.etiqueta}
          </li>
        ))}
      </ol>
    </nav>
  );
}
