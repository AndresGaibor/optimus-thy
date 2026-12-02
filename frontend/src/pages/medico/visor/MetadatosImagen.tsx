import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Button } from '../../../design-system';
import { formatearBytes, formatearDimensiones, formatearFecha } from './formato';

interface MetadatosImagenProps {
  /** Ecografía mostrada en el visor. */
  imagen: ImagenCaso;
}

/** Información real de la ecografía visible; no inventa datos de adquisición. */
export function MetadatosImagen({ imagen }: MetadatosImagenProps) {
  const [copiado, setCopiado] = useState(false);
  const [completo, setCompleto] = useState(false);
  const puedeCopiar =
    typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function';

  useEffect(() => {
    setCopiado(false);
    setCompleto(false);
  }, [imagen.id]);

  const copiarHuella = async () => {
    if (!puedeCopiar) return;
    try {
      await navigator.clipboard.writeText(imagen.sha256);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <section className="flex flex-col gap-3" aria-labelledby="visor-metadatos-titulo">
      <h3 id="visor-metadatos-titulo" className="visor-inspector-title">
        Información de la imagen
      </h3>
      <dl className="visor-meta-list">
        <div className="visor-meta-item">
          <dt className="visor-meta-label">Formato</dt>
          <dd className="visor-meta-value">{imagen.formato.toUpperCase()}</dd>
        </div>
        <div className="visor-meta-item">
          <dt className="visor-meta-label">Dimensiones</dt>
          <dd className="visor-meta-value">{formatearDimensiones(imagen.ancho, imagen.alto)}</dd>
        </div>
        <div className="visor-meta-item">
          <dt className="visor-meta-label">Tamaño del archivo</dt>
          <dd className="visor-meta-value">{formatearBytes(imagen.tamano_bytes)}</dd>
        </div>
        <div className="visor-meta-item">
          <dt className="visor-meta-label">Fecha de registro</dt>
          <dd className="visor-meta-value">{formatearFecha(imagen.creado_en)}</dd>
        </div>
        <div className="visor-meta-item">
          <dt className="visor-meta-label">SHA-256</dt>
          <dd className="visor-hash">
            <div className="flex min-w-0 flex-col gap-1">
              <code className="visor-meta-value">
                {completo ? imagen.sha256 : `${imagen.sha256.slice(0, 12)}…`}
              </code>
              <Button
                variant="link"
                size="sm"
                className="h-auto self-start px-0 text-caption"
                aria-expanded={completo}
                onClick={() => setCompleto((valor) => !valor)}
              >
                {completo ? 'Ocultar SHA-256 completo' : 'Ver SHA-256 completo'}
              </Button>
            </div>
            {puedeCopiar ? (
              <Button
                variant="ghost"
                size="icon"
                className="visor-control"
                aria-label={copiado ? 'SHA-256 copiado' : 'Copiar SHA-256'}
                title="Copiar SHA-256"
                onClick={() => void copiarHuella()}
              >
                {copiado ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </Button>
            ) : null}
          </dd>
        </div>
        <div className="visor-meta-item">
          <dt className="visor-meta-label">Saneamiento</dt>
          <dd className="visor-meta-value">
            {imagen.sin_metadatos_exif_dicom
              ? 'Metadatos EXIF/DICOM eliminados'
              : 'Saneamiento no confirmado'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
