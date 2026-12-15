import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Checkbox, Label, Select } from '../../../design-system';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';
import { disponibilidadDeVistas, ORDEN_VISTAS } from './resultadoVistas';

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
 * Para elegir qué representación verificada de la ecografía se muestra en el visor.
 * ## Cuándo no usarlo
 * No reemplaza la selección del nódulo ni la vista ampliada.
 * ## Anatomía
 * Vista única o selector accesible, disponibilidad bajo demanda, control de cajas en Hallazgos y
 * aviso de transición.
 * ## Accesibilidad
 * El selector conserva etiqueta y foco; las ausencias se explican en una divulgación con
 * `aria-expanded` y `aria-controls`, sin concatenar motivos en la barra.
 * ## Responsive
 * La barra envuelve en contenedores estrechos sin ocultar controles.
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
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const { disponibles, motivos } = disponibilidadDeVistas(imagen, nodulo, hayCajas);
  const soloOriginal = disponibles.length === 1 && disponibles[0] === 'original';
  const sinVistas = disponibles.length === 0;
  const ausentes = ORDEN_VISTAS.filter((clave) => motivos[clave] !== undefined);
  const detalleId = `${id}-disponibilidad`;

  return (
    <div className="resultado-controles-vista">
      {soloOriginal || sinVistas ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">
            {soloOriginal ? 'Original' : 'Sin vistas disponibles'}
          </span>
          {ausentes.length > 0 ? (
            <Button
              variant="link"
              size="sm"
              className="h-8 gap-1 px-0 underline underline-offset-2"
              aria-expanded={detalleAbierto}
              aria-controls={detalleId}
              onClick={() => setDetalleAbierto((valor) => !valor)}
            >
              {soloOriginal ? 'Otras vistas no disponibles' : 'Disponibilidad de vistas'}
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 transition-transform motion-reduce:transition-none ${
                  detalleAbierto ? 'rotate-180' : ''
                }`}
              />
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={`${id}-vista`}>Vista</Label>
          <Select
            id={`${id}-vista`}
            value={tipo}
            onChange={(evento) => onCambiar(evento.currentTarget.value as TipoArtefacto)}
          >
            {ORDEN_VISTAS.map((clave) => (
              <option key={clave} value={clave} disabled={motivos[clave] !== undefined}>
                {ETIQUETAS[clave]}
              </option>
            ))}
          </Select>
          {ausentes.length > 0 ? (
            <Button
              variant="link"
              size="sm"
              className="h-7 gap-1 self-start px-0 underline underline-offset-2"
              aria-expanded={detalleAbierto}
              aria-controls={detalleId}
              onClick={() => setDetalleAbierto((valor) => !valor)}
            >
              Disponibilidad de vistas
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 transition-transform motion-reduce:transition-none ${
                  detalleAbierto ? 'rotate-180' : ''
                }`}
              />
            </Button>
          ) : null}
        </div>
      )}

      {detalleAbierto && ausentes.length > 0 ? (
        <div id={detalleId} className="basis-full">
          <ul className="flex flex-col gap-1 text-caption text-muted-foreground">
            {ausentes.map((clave) => (
              <li key={clave}>
                <span className="font-medium text-foreground">{ETIQUETAS[clave]}:</span>{' '}
                {motivos[clave]}
              </li>
            ))}
          </ul>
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
