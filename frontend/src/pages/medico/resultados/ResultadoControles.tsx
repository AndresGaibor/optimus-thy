import { useId } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { NoduloInferencia } from '../../../api/resultados';
import { Checkbox, Input, Label, SegmentedControl } from '../../../design-system';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';
import { disponibilidadDeVistas } from './resultadoVistas';

interface ResultadoControlesProps {
  tipo: TipoArtefacto;
  onCambiar: (tipo: TipoArtefacto) => void;
  mostrarAnotaciones: boolean;
  onAlternarAnotaciones: () => void;
  hayCajas: boolean;
  imagen: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
  mensajeVista?: string | null;
  opacidadSuperposicion?: number | undefined;
  onCambiarOpacidadSuperposicion?: ((valor: number) => void) | undefined;
}

/**
 * ## Cuándo usarlo
 * Para alternar entre representaciones verificadas de la ecografía sin abrir un menú.
 * ## Cuándo no usarlo
 * No reemplaza la selección del nódulo ni la vista ampliada.
 * ## Anatomía
 * Botones segmentados para las vistas disponibles, opacidad de superposición, cajas de Hallazgos
 * y aviso de transición.
 * ## Accesibilidad
 * `SegmentedControl` expone un grupo con nombre y botones nativos `aria-pressed`; la opacidad usa
 * una etiqueta asociada y valor anunciado; el aviso de transición conserva `role="status"`.
 * ## Responsive
 * La barra envuelve en contenedores estrechos sin ocultar controles ni generar scroll horizontal.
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
  opacidadSuperposicion = 1,
  onCambiarOpacidadSuperposicion,
}: ResultadoControlesProps) {
  const id = useId();
  const { disponibles } = disponibilidadDeVistas(imagen, nodulo, hayCajas);
  const opciones = (['original', 'superposicion', 'hallazgos'] as const).filter((clave) =>
    disponibles.includes(clave),
  );
  const soloOriginal = opciones.length === 1 && opciones[0] === 'original';
  const mostrarSelector = !soloOriginal;
  const opacidad = Math.round(Math.min(1, Math.max(0, opacidadSuperposicion)) * 100);

  if (opciones.length === 0) {
    return (
      <div className="resultado-controles-vista">
        <span className="text-sm font-medium text-foreground">Sin vistas disponibles</span>
      </div>
    );
  }

  return (
    <div className="resultado-controles-vista">
      {mostrarSelector ? (
        <SegmentedControl
          label="Vista de la ecografía"
          options={opciones.map((clave) => ({ value: clave, label: ETIQUETAS[clave] }))}
          value={tipo}
          onChange={onCambiar}
        />
      ) : (
        <span className="text-sm font-medium text-foreground">Original</span>
      )}

      {tipo === 'superposicion' &&
      disponibles.includes('original') &&
      onCambiarOpacidadSuperposicion ? (
        <div className="resultado-control-opacidad">
          <Label htmlFor={`${id}-opacidad`} className="text-small text-muted-foreground">
            Opacidad
          </Label>
          <Input
            id={`${id}-opacidad`}
            type="range"
            min={20}
            max={100}
            step={5}
            value={opacidad}
            className="resultado-medidor"
            onChange={(evento) =>
              onCambiarOpacidadSuperposicion(Number(evento.currentTarget.value) / 100)
            }
          />
          <span className="text-small tabular-nums text-muted-foreground">{opacidad} %</span>
        </div>
      ) : null}

      {tipo === 'hallazgos' && hayCajas ? (
        <div className="resultado-control-cajas">
          <Checkbox
            id={`${id}-mostrar-cajas`}
            checked={mostrarAnotaciones}
            onChange={onAlternarAnotaciones}
          />
          <Label htmlFor={`${id}-mostrar-cajas`}>Mostrar cajas de detección</Label>
        </div>
      ) : null}

      {mensajeVista ? (
        <p className="basis-full text-small text-attention" role="status">
          {mensajeVista}
        </p>
      ) : null}
      {tipo === 'hallazgos' && hayCajas && !mostrarAnotaciones ? (
        <p className="basis-full text-small text-muted-foreground" role="status">
          Cajas de detección ocultas.
        </p>
      ) : null}
    </div>
  );
}
