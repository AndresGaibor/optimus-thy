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

const HORA = new Intl.DateTimeFormat('es-EC', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const DIA = new Intl.DateTimeFormat('es-EC', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function fechaHora(valor: string): string {
  try {
    return HORA.format(new Date(valor));
  } catch {
    return valor;
  }
}

function fechaDe(valor: string): Date | null {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function claveDia(fecha: Date | null): string {
  if (fecha === null) return 'sin-fecha';
  return [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, '0'),
    String(fecha.getDate()).padStart(2, '0'),
  ].join('-');
}

function etiquetaDia(fecha: Date | null): string {
  if (fecha === null) return 'Sin fecha';
  const texto = DIA.format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

interface GrupoDia {
  clave: string;
  etiqueta: string;
  items: HitoCronologia[];
}

/** Agrupa por día, ordena de más reciente a más antiguo y elimina hitos idénticos. */
function agruparPorDia(items: HitoCronologia[]): GrupoDia[] {
  const vistos = new Set<string>();
  const unicos = items.filter((item) => {
    const clave = [
      item.tipo,
      item.ocurrido_en,
      item.titulo,
      item.detalle ?? '',
      item.actor ?? '',
    ].join('|');
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
  const ordenados = [...unicos].sort((uno, dos) => {
    const a = fechaDe(uno.ocurrido_en)?.getTime() ?? Number.NEGATIVE_INFINITY;
    const b = fechaDe(dos.ocurrido_en)?.getTime() ?? Number.NEGATIVE_INFINITY;
    return b - a;
  });

  const grupos: GrupoDia[] = [];
  const porClave = new Map<string, GrupoDia>();
  for (const item of ordenados) {
    const fecha = fechaDe(item.ocurrido_en);
    const clave = claveDia(fecha);
    let grupo = porClave.get(clave);
    if (grupo === undefined) {
      grupo = { clave, etiqueta: etiquetaDia(fecha), items: [] };
      porClave.set(clave, grupo);
      grupos.push(grupo);
    }
    grupo.items.push(item);
  }
  return grupos;
}

/** Cronología del caso: hitos agrupados por día, con evento, fecha, detalle y actor. */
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

  const grupos = agruparPorDia(items);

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
        ) : grupos.length === 0 ? (
          <EmptyState
            as="h3"
            title="Aún no hay hitos"
            description="Los eventos del caso aparecerán aquí."
          />
        ) : (
          <div className="flex flex-col gap-6">
            {grupos.map((grupo) => (
              <section key={grupo.clave} aria-labelledby={`dia-${grupo.clave}`}>
                <h3
                  id={`dia-${grupo.clave}`}
                  className="mb-3 text-sm font-semibold text-foreground"
                >
                  {grupo.etiqueta}
                </h3>
                <ol className="flex flex-col">
                  {grupo.items.map((item, indice) => {
                    const Icono = ICONOS[item.tipo] ?? History;
                    return (
                      <li
                        key={`${grupo.clave}-${item.tipo}-${item.ocurrido_en}-${indice}`}
                        className="flex gap-3 pb-5 last:pb-0"
                      >
                        <div className="flex flex-col items-center">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-selection text-selection-foreground">
                            <Icono aria-hidden="true" className="size-4" />
                          </span>
                          {indice < grupo.items.length - 1 ? (
                            <span aria-hidden="true" className="mt-1 w-px flex-1 bg-border" />
                          ) : null}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <p className="text-sm font-medium text-foreground">{item.titulo}</p>
                          <time
                            dateTime={item.ocurrido_en}
                            className="text-small text-muted-foreground"
                          >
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
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
