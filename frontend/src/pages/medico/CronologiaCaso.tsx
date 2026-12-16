import { ClipboardCheck, FileText, History, Image, ScanLine, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, EmptyState, Spinner } from '../../design-system';
import {
  obtenerCronologia,
  type HitoCronologia,
  type TipoHitoCronologia,
} from '../../api/cronologia';

const ICONOS: Record<TipoHitoCronologia, typeof History> = {
  imagen: Image,
  inferencia: ScanLine,
  consentimiento: ShieldCheck,
  decision: ClipboardCheck,
  ficha: FileText,
  cambio_ficha: History,
};

const ZONA_HORARIA = 'America/Guayaquil';
const HORA = new Intl.DateTimeFormat('es-EC', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ZONA_HORARIA,
});
const DIA = new Intl.DateTimeFormat('es-EC', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: ZONA_HORARIA,
});
const PARTES_DIA = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: ZONA_HORARIA,
});

function fechaDe(valor: string): Date | null {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function claveDia(fecha: Date | null): string {
  if (fecha === null) return 'sin-fecha';
  const partes = Object.fromEntries(
    PARTES_DIA.formatToParts(fecha).map((parte) => [parte.type, parte.value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}`;
}

function etiquetaDia(fecha: Date | null): string {
  if (fecha === null) return 'Sin fecha';
  const texto = DIA.format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Texto de trabajo en español de producto; los nombres técnicos no cambian. */
function textoDeTrabajo(texto: string): string {
  return texto.replace(/inferencias?/gi, 'Análisis de IA');
}

/** Ruta autorizada al recurso exacto; sin recurso compatible no hay enlace. */
function rutaRecurso(item: HitoCronologia, casoId: string): string | null {
  if (!casoId || !item.recurso?.id) return null;
  const caso = encodeURIComponent(casoId);
  const recurso = encodeURIComponent(item.recurso.id);
  switch (item.recurso.tipo) {
    case 'imagen':
      return item.tipo === 'imagen'
        ? `/medico/casos/${caso}?tab=ecografias&imagen=${recurso}`
        : null;
    case 'inferencia':
      return item.tipo === 'inferencia'
        ? `/medico/casos/${caso}?tab=resultados&inferencia=${recurso}`
        : null;
    case 'ficha':
      return item.tipo === 'ficha' || item.tipo === 'cambio_ficha'
        ? `/medico/casos/${caso}?tab=ficha`
        : null;
    case 'consentimiento':
      return item.tipo === 'consentimiento' ? `/medico/casos/${caso}?tab=consentimientos` : null;
    default:
      return null;
  }
}

interface HitoIndexado {
  item: HitoCronologia;
  indice: number;
}

interface GrupoDia {
  clave: string;
  etiqueta: string;
  items: HitoIndexado[];
}

/** Elimina solo IDs repetidos; sin ID conserva todo y desempata por posición de origen. */
function agruparPorDia(items: HitoCronologia[]): GrupoDia[] {
  const vistos = new Set<string>();
  const ordenados: HitoIndexado[] = [];
  items.forEach((item, indice) => {
    if (item.id) {
      if (vistos.has(item.id)) return;
      vistos.add(item.id);
    }
    ordenados.push({ item, indice });
  });
  ordenados.sort((uno, dos) => {
    const a = fechaDe(uno.item.ocurrido_en)?.getTime() ?? null;
    const b = fechaDe(dos.item.ocurrido_en)?.getTime() ?? null;
    if (a === null && b !== null) return 1;
    if (b === null && a !== null) return -1;
    if (a !== null && b !== null && a !== b) return b - a;
    return uno.indice - dos.indice;
  });

  const grupos: GrupoDia[] = [];
  const porClave = new Map<string, GrupoDia>();
  for (const entrada of ordenados) {
    const fecha = fechaDe(entrada.item.ocurrido_en);
    const clave = claveDia(fecha);
    let grupo = porClave.get(clave);
    if (grupo === undefined) {
      grupo = { clave, etiqueta: etiquetaDia(fecha), items: [] };
      porClave.set(clave, grupo);
      grupos.push(grupo);
    }
    grupo.items.push(entrada);
  }
  return grupos;
}

/** Cronología del caso: eventos estables, hora institucional y enlaces solo a recursos exactos. */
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
                  {grupo.items.map(({ item, indice }, indiceGrupo) => {
                    const Icono = ICONOS[item.tipo] ?? History;
                    const destino = rutaRecurso(item, casoId);
                    const titulo =
                      item.tipo === 'inferencia' ? textoDeTrabajo(item.titulo) : item.titulo;
                    const detalle =
                      item.tipo === 'inferencia' && item.detalle
                        ? textoDeTrabajo(item.detalle)
                        : item.detalle;
                    const fecha = fechaDe(item.ocurrido_en);
                    return (
                      <li
                        key={`${grupo.clave}-${item.id ?? `sin-id-${indice}`}`}
                        className="flex gap-3 pb-5 last:pb-0"
                      >
                        <div className="flex flex-col items-center">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-selection text-selection-foreground">
                            <Icono aria-hidden="true" className="size-4" />
                          </span>
                          {indiceGrupo < grupo.items.length - 1 ? (
                            <span aria-hidden="true" className="mt-1 w-px flex-1 bg-border" />
                          ) : null}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          {destino ? (
                            <Link
                              to={destino}
                              className="w-fit text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              {titulo}
                            </Link>
                          ) : (
                            <p className="text-sm font-medium text-foreground">{titulo}</p>
                          )}
                          {fecha ? (
                            <time
                              dateTime={item.ocurrido_en}
                              className="text-small text-muted-foreground"
                            >
                              {HORA.format(fecha)}
                            </time>
                          ) : (
                            <span className="text-small text-muted-foreground">
                              Fecha no disponible
                            </span>
                          )}
                          {detalle ? <p className="text-sm text-foreground">{detalle}</p> : null}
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
