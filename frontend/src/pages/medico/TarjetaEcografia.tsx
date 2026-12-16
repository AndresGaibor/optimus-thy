import { FileText, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { Badge, Button, Spinner } from '../../design-system';
import { fechaCorta, horaCorta } from '../../lib/fecha';
import { clasificarResultado } from './resultadosFormato';
import type { EstadoRevision } from './revision';
import { DialogoNuevoAnalisis } from './inferencia/DialogoNuevoAnalisis';
import { formatearDimensiones } from './visor/formato';

interface TarjetaEcografiaProps {
  imagen: ImagenCaso;
  posicion: number;
  analizando: string | null;
  puedeAnalizar: boolean;
  onAbrir: (disparador?: HTMLButtonElement) => void;
  /** Solo inicia un análisis después de la confirmación explícita del diálogo. */
  onAnalizar: () => void;
  resultado?: Inferencia | undefined;
  onVerResultado?: ((inferenciaId: string) => void) | undefined;
  revision?: EstadoRevision | undefined;
  fallido?: boolean;
  cargandoResultados?: boolean;
  errorResultados?: string | null;
  pacienteId?: string | undefined;
  registrarDisparador: (id: string, elemento: HTMLButtonElement | null) => void;
}

const REVISION: Record<EstadoRevision, { texto: string; tono: 'success' | 'warning' | 'neutral' }> =
  {
    revisado: { texto: 'Resultado disponible', tono: 'success' },
    pendiente: { texto: 'Pendiente de revisión', tono: 'warning' },
    sin_verificar: { texto: 'No disponible', tono: 'neutral' },
  };

/** Tarjeta de ecografía con estado textual, visor por teclado y acciones seguras. */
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
  cargandoResultados = false,
  errorResultados = null,
  pacienteId,
  registrarDisparador,
}: TarjetaEcografiaProps) {
  const [fallo, setFallo] = useState(false);
  const dimensiones = formatearDimensiones(imagen.ancho, imagen.alto);
  const procesando = analizando === imagen.id;
  const clasificacion = resultado ? clasificarResultado(resultado.resultado) : null;
  const estadoRevision = revision ?? (resultado?.revisada ? 'revisado' : 'pendiente');
  const revisionVisible = resultado ? REVISION[estadoRevision] : null;
  const puedeAnalizarAhora =
    puedeAnalizar && analizando === null && !cargandoResultados && !errorResultados;
  const destino =
    pacienteId && imagen.caso_id
      ? `/medico/pacientes/${encodeURIComponent(pacienteId)}/inferencia?caso=${encodeURIComponent(imagen.caso_id)}&imagen=${encodeURIComponent(imagen.id)}`
      : null;
  const textoEstado = procesando
    ? 'En curso'
    : fallido || errorResultados
      ? 'No disponible'
      : cargandoResultados && !resultado
        ? 'Consultando resultados…'
        : resultado
          ? (revisionVisible?.texto ?? 'Resultado disponible')
          : 'Sin analizar';
  const tonoEstado = procesando
    ? 'info'
    : fallido || errorResultados
      ? 'danger'
      : cargandoResultados
        ? 'info'
        : (revisionVisible?.tono ?? 'neutral');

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
        <h3 className="visor-gallery-position">Ecografía {posicion}</h3>
        <p className="visor-gallery-data">
          {fechaCorta(imagen.creado_en) ?? 'Fecha no disponible'}
          {horaCorta(imagen.creado_en) ? ` · ${horaCorta(imagen.creado_en)}` : ''}
          {imagen.formato ? ` · ${imagen.formato.toUpperCase()}` : ''}
          {dimensiones === 'No disponible' ? '' : ` · ${dimensiones}`}
        </p>

        <Badge tone={tonoEstado}>{textoEstado}</Badge>
        {resultado && clasificacion && revisionVisible ? (
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption text-muted-foreground">
                {fallido || errorResultados ? 'Resultado anterior' : 'Resultado del modelo'}
              </span>
              <Badge tone={clasificacion.tono}>{clasificacion.texto}</Badge>
            </div>
            {fallido || errorResultados ? (
              <Badge tone={revisionVisible.tono}>{revisionVisible.texto}</Badge>
            ) : null}
            {fallido ? (
              <p className="text-small text-muted-foreground">
                El nuevo análisis falló; se conserva el resultado anterior.
              </p>
            ) : null}
            {errorResultados ? (
              <p className="text-small text-muted-foreground">
                No se pudo verificar si hay análisis más recientes.
              </p>
            ) : null}
          </div>
        ) : fallido ? (
          <p className="text-small text-muted-foreground">
            El análisis nuevo falló. Abre el análisis para revisar opciones.
          </p>
        ) : errorResultados ? (
          <p className="text-small text-muted-foreground">
            No se pudo verificar si hay análisis previos.
          </p>
        ) : null}

        <div className="visor-gallery-actions items-center">
          {resultado && onVerResultado ? (
            <Button size="sm" onClick={() => onVerResultado(resultado.id)}>
              <FileText aria-hidden="true" />
              Ver resultado
            </Button>
          ) : destino ? (
            <Button asChild size="sm">
              <Link to={destino}>
                <ScanLine aria-hidden="true" />
                Abrir análisis
              </Link>
            </Button>
          ) : (
            <Button
              size="sm"
              disabled
              title="Falta el identificador del paciente para abrir el análisis"
            >
              <ScanLine aria-hidden="true" />
              Abrir análisis
            </Button>
          )}
          {resultado ? (
            <DialogoNuevoAnalisis bloqueado={!puedeAnalizarAhora} onConfirmar={onAnalizar} />
          ) : null}
        </div>
        {procesando ? (
          <Spinner size="sm" label={`Análisis de IA en curso para la ecografía ${posicion}`} />
        ) : null}
      </div>
    </article>
  );
}
