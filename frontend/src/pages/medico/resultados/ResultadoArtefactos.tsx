import { Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { Button, Dialog, Spinner } from '../../../design-system';

type TipoArtefacto = 'original' | 'superposicion' | 'mascara' | 'mgac';

const ETIQUETAS: Record<TipoArtefacto, string> = {
  original: 'Original',
  superposicion: 'Nódulo marcado',
  mascara: 'Máscara',
  mgac: 'Contorno',
};

interface ResultadoArtefactosProps {
  inferencia: Inferencia;
  imagen?: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
}

function urlDe(
  tipo: TipoArtefacto,
  imagen: ImagenCaso | undefined,
  nodulo: NoduloInferencia | null,
): string | null {
  if (tipo === 'original') return imagen?.url ?? null;
  if (!nodulo) return null;
  if (tipo === 'superposicion') return nodulo.artefactos.superposicion_url ?? null;
  if (tipo === 'mascara') return nodulo.artefactos.mascara_url ?? null;
  return nodulo.artefactos.mgac_url ?? null;
}

/**
 * Visor de recursos de una inferencia: original, superposición, máscara y MGAC.
 *
 * El reintento de Original refresca solo las imágenes del caso; el de Máscara,
 * Superposición y MGAC, solo los resultados. No genera artefactos nuevos ni
 * reutiliza miniaturas fuera de la pantalla clínica, y nunca añade parámetros
 * ni registra las URLs firmadas.
 */
export function ResultadoArtefactos({
  inferencia,
  imagen,
  nodulo,
  onRefrescar,
  onRefrescarImagenes,
}: ResultadoArtefactosProps) {
  const [tipo, setTipo] = useState<TipoArtefacto>(() =>
    urlDe('superposicion', imagen, nodulo) ? 'superposicion' : 'original',
  );
  const [estado, setEstado] = useState<'cargando' | 'disponible' | 'no_disponible'>(
    imagen?.url ? 'cargando' : 'no_disponible',
  );
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [actualizando, setActualizando] = useState(false);
  const [ampliado, setAmpliado] = useState(false);
  const [errorAmpliado, setErrorAmpliado] = useState(false);

  const url = urlDe(tipo, imagen, nodulo);

  useEffect(() => {
    setTipo((actual) => (urlDe(actual, imagen, nodulo) ? actual : 'original'));
  }, [inferencia.id, nodulo?.indice, imagen, nodulo]);

  useEffect(() => {
    setError(false);
    setErrorAmpliado(false);
    setIntento(0);
    setEstado(url ? 'cargando' : 'no_disponible');
  }, [tipo, url, inferencia.id, nodulo?.indice]);

  const reintentar = async () => {
    if (!url || actualizando) return;
    setActualizando(true);
    setError(false);
    setEstado('cargando');
    setIntento((valor) => valor + 1);
    const refrescar = tipo === 'original' ? (onRefrescarImagenes ?? onRefrescar) : onRefrescar;
    try {
      await refrescar();
    } catch {
      setError(true);
      setEstado('disponible');
    } finally {
      setActualizando(false);
    }
  };

  return (
    <div className="resultado-visor-superficie">
      <div
        className="flex flex-wrap gap-1.5 px-3 pt-3"
        role="group"
        aria-label="Recursos de la inferencia"
      >
        {(Object.keys(ETIQUETAS) as TipoArtefacto[]).map((clave) => (
          <Button
            key={clave}
            variant={tipo === clave ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={tipo === clave}
            onClick={() => setTipo(clave)}
          >
            {ETIQUETAS[clave]}
          </Button>
        ))}
      </div>
      <div className="resultado-lienzo visor-clinical">
        {estado === 'cargando' && !error ? (
          <div className="resultado-lienzo-estado">
            <Spinner size="lg" label={`Cargando ${ETIQUETAS[tipo].toLowerCase()}`} />
          </div>
        ) : null}
        {url && !error ? (
          <img
            key={`${tipo}-${url}-${intento}`}
            src={url}
            alt={`Recurso ${ETIQUETAS[tipo].toLowerCase()} de la inferencia`}
            className="resultado-lienzo-imagen"
            draggable={false}
            onLoad={() => setEstado('disponible')}
            onError={() => {
              setError(true);
              setEstado('no_disponible');
            }}
          />
        ) : null}
        {!url ? (
          <p className="resultado-lienzo-estado resultado-lienzo-texto-muted text-sm">
            No disponible para esta inferencia.
          </p>
        ) : null}
        {error ? (
          <div className="resultado-lienzo-estado flex flex-col items-center gap-2">
            <p className="text-sm font-medium">
              No se pudo cargar el recurso. La URL firmada pudo expirar.
            </p>
            <Button
              variant="outline"
              size="sm"
              loading={actualizando}
              onClick={() => void reintentar()}
            >
              Reintentar
            </Button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3">
        <p className="text-small text-muted-foreground">
          {error ? 'El recurso no está disponible en este momento.' : ''}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!url || error}
          onClick={() => {
            setErrorAmpliado(false);
            setAmpliado(true);
          }}
        >
          <Maximize2 aria-hidden="true" />
          Ampliar
        </Button>
      </div>
      {url ? (
        <Dialog
          open={ampliado}
          onOpenChange={setAmpliado}
          title={`${ETIQUETAS[tipo]} · Nódulo ${nodulo?.indice ?? 'sin detalle'}`}
          description="Vista ampliada del recurso de la inferencia."
          size="wide"
        >
          {errorAmpliado ? (
            <p className="text-sm text-muted-foreground">No se pudo cargar el recurso ampliado.</p>
          ) : (
            <div className="resultado-lienzo resultado-lienzo-ampliado visor-clinical">
              <img
                src={url}
                alt={`Vista ampliada: ${ETIQUETAS[tipo].toLowerCase()}`}
                className="resultado-lienzo-imagen"
                draggable={false}
                onError={() => setErrorAmpliado(true)}
              />
            </div>
          )}
        </Dialog>
      ) : null}
    </div>
  );
}
