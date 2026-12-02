import { ClipboardCheck, FileText, History, Image, ScanLine, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, EmptyState, Spinner } from '../../design-system';
import { obtenerCronologia, type HitoCronologia } from '../../api/cronologia';

const ICONOS = {
  imagen: Image,
  inferencia: ScanLine,
  consentimiento: ShieldCheck,
  decision: ClipboardCheck,
  ficha: FileText,
  cambio_ficha: History,
} as const;

function fechaHora(valor: string): string {
  try {
    return new Intl.DateTimeFormat('es-EC', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

/** Cronología del caso como una única línea de hitos, en el orden entregado por la API. */
export function CronologiaCaso({ casoId }: { casoId: string }) {
  const [items, setItems] = useState<HitoCronologia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    if (casoId === '') return;
    setCargando(true);
    setError(null);
    try {
      const datos = await obtenerCronologia(casoId);
      if (actual !== solicitud.current) return;
      setItems(datos);
    } catch {
      if (actual !== solicitud.current) return;
      setItems([]);
      setError('No se pudo cargar la cronología.');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [casoId]);

  useEffect(() => {
    setItems([]);
    void cargar();
    return () => {
      solicitud.current += 1;
    };
  }, [cargar]);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="cronologia-titulo">
      <h2 id="cronologia-titulo" className="text-lg font-semibold text-foreground">
        Cronología
      </h2>
      <div className="rounded-card border border-border bg-surface p-4">
        {cargando ? (
          <div className="flex items-center gap-2 text-muted-foreground" role="status">
            <Spinner /> Cargando la cronología…
          </div>
        ) : error ? (
          <Callout tone="danger" role="alert">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <Button variant="secondary" size="sm" onClick={() => void cargar()}>
                Reintentar
              </Button>
            </div>
          </Callout>
        ) : items.length === 0 ? (
          <EmptyState
            as="h3"
            title="Aún no hay hitos"
            description="Los eventos del caso aparecerán aquí."
          />
        ) : (
          <ol className="flex flex-col">
            {items.map((item, indice) => {
              const Icono = ICONOS[item.tipo] ?? History;
              return (
                <li
                  key={`${item.tipo}-${item.ocurrido_en}-${indice}`}
                  className="flex gap-3 pb-5 last:pb-0"
                >
                  <div className="flex flex-col items-center">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-selection text-selection-foreground">
                      <Icono aria-hidden="true" className="size-4" />
                    </span>
                    {indice < items.length - 1 ? (
                      <span aria-hidden="true" className="mt-1 w-px flex-1 bg-border" />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-sm font-medium text-foreground">{item.titulo}</p>
                    <time dateTime={item.ocurrido_en} className="text-small text-muted-foreground">
                      {fechaHora(item.ocurrido_en)}
                    </time>
                    {item.detalle ? (
                      <p className="text-sm text-foreground">{item.detalle}</p>
                    ) : null}
                    {item.actor ? (
                      <p className="text-small text-muted-foreground">Actor: {item.actor}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
