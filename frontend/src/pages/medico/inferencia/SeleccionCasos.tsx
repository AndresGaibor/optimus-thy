import { useState } from 'react';
import type { CasoResumen } from '../../../api/pacientes';
import { fechaCorta } from '../../../lib/fecha';
import { Button } from '../../../design-system';

/** Permite elegir y confirmar el caso que dará contexto al análisis. */
export function SeleccionCasos({
  casos,
  onAbrir,
}: {
  casos: CasoResumen[];
  onAbrir: (id: string) => void;
}) {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);

  return (
    <section aria-labelledby="seleccion-caso-titulo" className="space-y-4">
      <div className="space-y-1">
        <h2 id="seleccion-caso-titulo" className="text-lg font-semibold text-foreground">
          Selecciona el caso clínico
        </h2>
        <p className="text-small text-muted-foreground">
          Elige un caso para continuar con el análisis de sus ecografías.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {casos.map((caso) => {
          const fecha = fechaCorta(caso.creado_en);
          return (
            <li key={caso.id}>
              <Button
                type="button"
                variant={seleccionado === caso.id ? 'secondary' : 'outline'}
                aria-pressed={seleccionado === caso.id}
                className="h-auto min-h-20 w-full justify-start whitespace-normal px-4 py-3 text-left"
                onClick={() => setSeleccionado(caso.id)}
              >
                <span className="flex flex-col items-start gap-1">
                  <span className="font-semibold">{caso.codigo}</span>
                  <span className="text-small text-muted-foreground">
                    Fecha del caso: {fecha ?? 'No disponible'}
                  </span>
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        onClick={() => seleccionado && onAbrir(seleccionado)}
        disabled={seleccionado === null}
      >
        Abrir caso seleccionado
      </Button>
    </section>
  );
}
