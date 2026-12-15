import { useId } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { NoduloInferencia } from '../../../api/resultados';
import { Checkbox, Label, Select } from '../../../design-system';
import { ETIQUETAS, urlDe, type TipoArtefacto } from './resultadoArtefactosTipos';

interface ResultadoControlesProps {
  tipo: TipoArtefacto;
  onCambiar: (tipo: TipoArtefacto) => void;
  mostrarAnotaciones: boolean;
  onAlternarAnotaciones: () => void;
  hayCajas: boolean;
  imagen: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
  mensajeVista?: string | null;
}

/**
 * ## Cuándo usarlo
 * Para elegir qué representación de la ecografía y sus anotaciones se muestra.
 * ## Cuándo no usarlo
 * No reemplaza el visor ampliado ni la selección del nódulo.
 * ## Anatomía
 * Etiqueta, selector nativo accesible, control de cajas y estados explicativos.
 * ## Accesibilidad
 * Mantiene el nombre del selector, opciones deshabilitadas explicadas y el estado de las cajas.
 * ## Responsive
 * Distribuye controles en varias líneas en contenedores estrechos.
 */
export function ResultadoControles({
  tipo,
  onCambiar,
  mostrarAnotaciones,
  onAlternarAnotaciones,
  hayCajas,
  imagen,
  nodulo,
  mensajeVista,
}: ResultadoControlesProps) {
  const id = useId();
  const opciones: TipoArtefacto[] = ['original', 'hallazgos', 'superposicion', 'mascara', 'mgac'];
  const disponible = (clave: TipoArtefacto) =>
    urlDe(clave, imagen, nodulo) !== null && (clave !== 'hallazgos' || hayCajas);
  const estadoAusente = (clave: TipoArtefacto) =>
    clave === 'original'
      ? 'Falta la imagen original.'
      : clave === 'hallazgos' && !hayCajas
        ? 'Falta geometría verificada de las cajas.'
        : 'Falta el artefacto para esta selección.';
  const ausentes = opciones.filter((clave) => !disponible(clave));

  return (
    <div className="resultado-controles-vista">
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={`${id}-vista`}>Vista de la ecografía</Label>
        <Select
          id={`${id}-vista`}
          value={tipo}
          onChange={(evento) => onCambiar(evento.currentTarget.value as TipoArtefacto)}
        >
          {opciones.map((clave) => (
            <option key={clave} value={clave} disabled={!disponible(clave)}>
              {ETIQUETAS[clave]}
            </option>
          ))}
        </Select>
        {ausentes.length > 0 ? (
          <p className="text-caption text-muted-foreground" role="status">
            {ausentes.map((clave) => `${ETIQUETAS[clave]}: ${estadoAusente(clave)}`).join(' ')}
          </p>
        ) : null}
      </div>
      {tipo === 'hallazgos' ? (
        <div className="resultado-control-cajas">
          <Checkbox
            id={`${id}-mostrar-cajas`}
            checked={mostrarAnotaciones}
            onChange={onAlternarAnotaciones}
          />
          <Label htmlFor={`${id}-mostrar-cajas`}>Mostrar cajas de detección</Label>
        </div>
      ) : null}
      {tipo === 'superposicion' ? (
        <p className="text-caption text-muted-foreground">
          Imagen generada por el modelo; las marcas forman parte del archivo.
        </p>
      ) : null}
      {mensajeVista ? (
        <p className="text-small text-attention" role="status">
          {mensajeVista}
        </p>
      ) : null}
      {tipo === 'hallazgos' && !mostrarAnotaciones ? (
        <p className="text-small text-muted-foreground" role="status">
          Cajas de detección ocultas.
        </p>
      ) : null}
    </div>
  );
}
