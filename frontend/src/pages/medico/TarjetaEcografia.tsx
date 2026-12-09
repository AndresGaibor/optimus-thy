import { FileText, Maximize2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { ActionsMenu, Badge, Button, Spinner } from '../../design-system';
import { fechaCorta, horaCorta } from '../../lib/fecha';
import { clasificarResultado } from './resultadosFormato';
import type { EstadoRevision } from './useRevisionResultados';
import { formatearDimensiones } from './visor/formato';

interface TarjetaEcografiaProps {
  imagen: ImagenCaso;
  posicion: number;
  analizando: string | null;
  puedeAnalizar: boolean;
  onAbrir: (disparador?: HTMLButtonElement) => void;
  onAnalizar: () => void;
  /** Último análisis de esta ecografía, si existe. */
  resultado?: Inferencia | undefined;
  onVerResultado?: ((inferenciaId: string) => void) | undefined;
  /** Estado de revisión médica de la inferencia, si se pudo consultar. */
  revision?: EstadoRevision | undefined;
  /** El trabajo de esta ecografía terminó con error. */
  fallido?: boolean;
  registrarDisparador: (id: string, elemento: HTMLButtonElement | null) => void;
}

const REVISION: Record<EstadoRevision, { texto: string; tono: 'success' | 'warning' | 'neutral' }> =
  {
    revisado: { texto: 'Revisado', tono: 'success' },
    pendiente: { texto: 'Pendiente de revisión', tono: 'warning' },
    sin_verificar: { texto: 'Revisión sin verificar', tono: 'neutral' },
  };

/** Tarjeta de una ecografía con miniatura accesible, estado y acciones diferenciadas. */
export function TarjetaEcografia({
  imagen,
  posicion,
  analizando,
  puedeAnalizar,
  onAbrir,
  onAnalizar,
  resultado,
  onVerResultado,
  revision,
  fallido = false,
  registrarDisparador,
}: TarjetaEcografiaProps) {
  const [fallo, setFallo] = useState(false);
  const dimensiones = formatearDimensiones(imagen.ancho, imagen.alto);
  const procesando = analizando === imagen.id;
  const clasificacion = resultado ? clasificarResultado(resultado.resultado) : null;
  const revisionVisible = resultado ? REVISION[revision ?? 'sin_verificar'] : null;
  const puedeAnalizarAhora = puedeAnalizar && analizando === null;

  useEffect(() => {
    setFallo(false);
  }, [imagen.url]);

  return (
    <article className="visor-gallery-card">
      <Button
        ref={(elemento) => registrarDisparador(imagen.id, elemento)}
        type="button"
        variant="ghost"
        className="visor-gallery-thumb"
        aria-label={`${fallo ? 'Sin vista previa. ' : ''}Abrir visor de la ecografía ${posicion}`}
        onClick={(evento) => onAbrir(evento.currentTarget)}
      >
        {fallo ? (
          <span className="visor-gallery-fallback">Sin vista previa</span>
        ) : (
          <img
            src={imagen.url}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="visor-gallery-image"
            onError={() => setFallo(true)}
          />
        )}
      </Button>
      <div className="visor-gallery-info">
        <h3 className="visor-gallery-position">
          {fechaCorta(imagen.creado_en) ?? `Ecografía ${posicion}`}
          {horaCorta(imagen.creado_en) ? ` · ${horaCorta(imagen.creado_en)}` : ''}
        </h3>
        <p className="visor-gallery-data">
          {imagen.formato.toUpperCase()}
          {dimensiones === 'No disponible' ? '' : ` · ${dimensiones}`}
        </p>

        {procesando ? (
          <Badge tone="info">Procesando…</Badge>
        ) : fallido ? (
          <Badge tone="danger">Análisis fallido</Badge>
        ) : clasificacion && revisionVisible ? (
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption text-muted-foreground">Resultado del modelo</span>
              <Badge tone={clasificacion.tono}>{clasificacion.texto}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption text-muted-foreground">Revisión médica</span>
              <Badge tone={revisionVisible.tono}>{revisionVisible.texto}</Badge>
            </div>
          </div>
        ) : (
          <p className="visor-gallery-data">Sin analizar</p>
        )}

        <div className="visor-gallery-actions items-center">
          {resultado && onVerResultado ? (
            <>
              <Button size="sm" onClick={() => onVerResultado(resultado.id)}>
                <FileText aria-hidden="true" />
                Ver resultado
              </Button>
              <Button variant="ghost" size="sm" onClick={onAnalizar} disabled={!puedeAnalizarAhora}>
                <Sparkles aria-hidden="true" />
                Analizar de nuevo
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={onAnalizar} disabled={!puedeAnalizarAhora}>
              <Sparkles aria-hidden="true" />
              {fallido ? 'Reintentar análisis' : 'Analizar'}
            </Button>
          )}
          <ActionsMenu
            label={`Acciones de la ecografía ${posicion}`}
            items={[
              {
                label: 'Abrir visor',
                accessibleLabel: `Abrir visor de la ecografía ${posicion}`,
                icon: Maximize2,
                onSelect: () => onAbrir(),
              },
            ]}
          />
        </div>
        {procesando ? <Spinner size="sm" label={`Analizando la ecografía ${posicion}`} /> : null}
      </div>
    </article>
  );
}
