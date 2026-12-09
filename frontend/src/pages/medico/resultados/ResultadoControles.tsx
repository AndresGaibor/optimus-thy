import type { ImagenCaso } from '../../../api/imagenes';
import type { NoduloInferencia } from '../../../api/resultados';
import { Button } from '../../../design-system';
import {
  AVANZADAS,
  ETIQUETAS,
  PRIMARIAS,
  urlDe,
  type TipoArtefacto,
} from './resultadoArtefactosTipos';

interface ResultadoControlesProps {
  tipo: TipoArtefacto;
  onCambiar: (tipo: TipoArtefacto) => void;
  mostrarAnotaciones: boolean;
  onAlternarAnotaciones: () => void;
  hayCajas: boolean;
  imagen: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
}

/** Vistas primarias y opciones avanzadas del visor de artefactos. */
export function ResultadoControles({
  tipo,
  onCambiar,
  mostrarAnotaciones,
  onAlternarAnotaciones,
  hayCajas,
  imagen,
  nodulo,
}: ResultadoControlesProps) {
  const boton = (clave: TipoArtefacto) => {
    const disponible = urlDe(clave, imagen, nodulo) !== null && (clave !== 'hallazgos' || hayCajas);
    return (
      <Button
        key={clave}
        variant={tipo === clave ? 'secondary' : 'ghost'}
        size="sm"
        aria-pressed={tipo === clave}
        disabled={!disponible}
        title={disponible ? undefined : 'Esta representación no está disponible para la selección.'}
        onClick={() => onCambiar(clave)}
      >
        {ETIQUETAS[clave]}
      </Button>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3">
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Vistas principales del resultado"
      >
        {PRIMARIAS.filter((clave) => clave !== 'hallazgos' || hayCajas).map(boton)}
      </div>
      {AVANZADAS.some((clave) => urlDe(clave, imagen, nodulo) !== null) || hayCajas ? (
        <details // ui-excepcion: divulgación nativa para opciones avanzadas del visor
          className="resultado-opciones-avanzadas"
        >
          <summary // ui-excepcion: resumen nativo de la divulgación
          >
            Opciones avanzadas
          </summary>
          <div
            className="mt-2 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Representaciones avanzadas"
          >
            {AVANZADAS.filter((clave) => urlDe(clave, imagen, nodulo) !== null).map(boton)}
            <Button
              variant={mostrarAnotaciones ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={mostrarAnotaciones}
              onClick={onAlternarAnotaciones}
              disabled={!hayCajas || tipo !== 'hallazgos'}
            >
              {mostrarAnotaciones ? 'Ocultar anotaciones' : 'Mostrar anotaciones'}
            </Button>
          </div>
        </details>
      ) : null}
    </div>
  );
}
