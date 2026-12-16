import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../../design-system';
import { ValorCopiable } from '../resultados/ValorCopiable';
import type { ContextoClinicoConclusion } from './compartidos';

interface DetalleTecnicoConclusion {
  etiqueta: string;
  valor: string;
}

interface IdentificacionConclusionProps {
  casoId: string;
  inferenciaId: string;
  imagenId?: string | undefined;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  autorId?: string | null | undefined;
  detallesTecnicos?: DetalleTecnicoConclusion[] | undefined;
}

/**
 * Contexto clínico legible y detalle técnico expandible para el diálogo de conclusión.
 *
 * Cuándo usarlo: en confirmación y lectura de una conclusión médica.
 * Cuándo no usarlo: como tarjeta permanente en el panel clínico.
 * Anatomía: resumen de paciente/caso/ecografía/análisis y divulgación con detalles técnicos e IDs completos.
 * Accesibilidad: el botón usa `aria-expanded`/`aria-controls` y cada valor técnico tiene copia nombrada.
 * Responsive: dos columnas en escritorio y una columna en anchos estrechos.
 */
export function IdentificacionConclusion({
  casoId,
  inferenciaId,
  imagenId,
  contextoClinico,
  autorId,
  detallesTecnicos,
}: IdentificacionConclusionProps) {
  const [abierto, setAbierto] = useState(false);
  const panelId = useId();
  const paciente = contextoClinico?.pacienteCodigo?.trim() || 'No disponible';
  const caso = contextoClinico?.casoCodigo?.trim() || 'No disponible';
  const ecografia = contextoClinico?.imagenReferencia?.trim() || 'No disponible';
  const analisis = contextoClinico?.inferenciaReferencia?.trim() || 'No disponible';

  return (
    <div className="mb-4 flex flex-col gap-3">
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Paciente</dt>
          <dd>{paciente}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Caso</dt>
          <dd>{caso}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Ecografía</dt>
          <dd>{ecografia}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Análisis</dt>
          <dd>{analisis}</dd>
        </div>
      </dl>
      <div>
        <Button
          variant="link"
          size="sm"
          className="h-8 px-0"
          aria-expanded={abierto}
          aria-controls={panelId}
          onClick={() => setAbierto((valor) => !valor)}
        >
          Detalles técnicos
          <ChevronDown
            aria-hidden="true"
            className={`size-4 transition-transform motion-reduce:transition-none ${
              abierto ? 'rotate-180' : ''
            }`}
          />
        </Button>
        {abierto ? (
          <dl id={panelId} className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            {detallesTecnicos?.map((detalle) => (
              <div key={detalle.etiqueta}>
                <dt className="text-muted-foreground">{detalle.etiqueta}</dt>
                <dd>{detalle.valor}</dd>
              </div>
            ))}
            <div>
              <dt className="text-muted-foreground">ID del caso</dt>
              <dd>
                <ValorCopiable valor={casoId} etiqueta="ID de caso" />
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">ID de la inferencia</dt>
              <dd>
                <ValorCopiable valor={inferenciaId} etiqueta="ID de inferencia" />
              </dd>
            </div>
            {imagenId ? (
              <div>
                <dt className="text-muted-foreground">ID de la imagen</dt>
                <dd>
                  <ValorCopiable valor={imagenId} etiqueta="ID de imagen" />
                </dd>
              </div>
            ) : null}
            {autorId ? (
              <div>
                <dt className="text-muted-foreground">ID del autor</dt>
                <dd>
                  <ValorCopiable valor={autorId} etiqueta="ID del autor" />
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </div>
    </div>
  );
}
