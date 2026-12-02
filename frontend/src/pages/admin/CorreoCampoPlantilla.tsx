import { useId, useRef } from 'react';
import { Button, Input, Label, Textarea } from '../../design-system';
import { insertarVariable } from './plantillaCorreo';
import { avisoMarcador, previa, VARIABLES, type CampoPlantilla } from './plantilla-marcadores';

export interface CorreoCampoPlantillaProps {
  campo: CampoPlantilla;
  valor: string;
  error?: string | undefined;
  /** Muestra el error solo después de interactuar con el campo. */
  mostrarError: boolean;
  deshabilitado: boolean;
  onCambio: (valor: string) => void;
  onTocar: () => void;
}

/**
 * Un campo del correo en modo Diseño, con sus acciones de variable junto a la etiqueta.
 *
 * ## Cuándo usarlo
 * Dentro del editor de la plantilla, una vez por cada campo de `CAMPOS`.
 * ## Cuándo no usarlo
 * No sirve para campos con HTML libre ni fuera del editor de la plantilla.
 * ## Anatomía
 * Etiqueta con botones «+ variable», control de una o varias líneas, ayuda, ejemplo y avisos.
 * ## Accesibilidad
 * La etiqueta enlaza el control; las acciones tienen nombre accesible con el campo; la inserción
 * reemplaza la selección recordada y restaura foco y cursor; el aviso usa `role="status"`.
 * ## Responsive
 * Ocupa el ancho disponible; los botones se envuelven en móvil sin desbordar.
 */
export function CorreoCampoPlantilla({
  campo,
  valor,
  error,
  mostrarError,
  deshabilitado,
  onCambio,
  onTocar,
}: CorreoCampoPlantillaProps) {
  const id = useId();
  const ayudaId = `${id}-ayuda`;
  const errorId = `${id}-error`;
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const seleccion = useRef({ inicio: valor.length, fin: valor.length });
  const aviso = avisoMarcador(valor);

  const recordar = () => {
    const nodo = ref.current;
    if (!nodo) return;
    seleccion.current = {
      inicio: nodo.selectionStart ?? valor.length,
      fin: nodo.selectionEnd ?? valor.length,
    };
  };

  const insertar = (clave: string) => {
    const { texto, cursor } = insertarVariable(
      valor,
      clave,
      seleccion.current.inicio,
      seleccion.current.fin,
    );
    seleccion.current = { inicio: cursor, fin: cursor };
    onCambio(texto);
    requestAnimationFrame(() => {
      const nodo = ref.current;
      if (!nodo) return;
      nodo.focus();
      nodo.setSelectionRange(cursor, cursor);
    });
  };

  const descrito =
    [aviso ? ayudaId : null, mostrarError && error ? errorId : null].filter(Boolean).join(' ') ||
    undefined;

  const comunes = {
    id,
    disabled: deshabilitado,
    'aria-describedby': descrito,
    'aria-invalid': mostrarError && error ? true : undefined,
    onSelect: recordar,
    onKeyUp: recordar,
    onClick: recordar,
    onBlur: () => {
      recordar();
      onTocar();
    },
  };

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <Label htmlFor={id} className="text-small">
          {campo.etiqueta}
        </Label>
        {campo.variables.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1">
            {campo.variables.map((variable) => {
              const fila = VARIABLES.find((item) => item.clave === variable);
              return (
                <Button
                  key={variable}
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-small text-brand"
                  aria-label={`Añadir ${fila?.etiqueta.toLowerCase() ?? variable} en ${campo.etiqueta}`}
                  disabled={deshabilitado}
                  onClick={() => insertar(variable)}
                >
                  + {fila?.etiqueta ?? variable}
                </Button>
              );
            })}
          </div>
        ) : null}
      </div>

      {campo.filas > 0 ? (
        <Textarea
          {...comunes}
          rows={campo.filas}
          value={valor}
          ref={(nodo) => {
            ref.current = nodo;
          }}
          onChange={(evento) => onCambio(evento.target.value)}
        />
      ) : (
        <Input
          {...comunes}
          value={valor}
          ref={(nodo) => {
            ref.current = nodo;
          }}
          onChange={(evento) => onCambio(evento.target.value)}
        />
      )}

      <p id={ayudaId} className="text-small text-muted-foreground">
        {campo.ayuda}
      </p>
      {valor.includes('{{') ? (
        <p className="text-small text-muted-foreground">Así se verá: {previa(valor)}</p>
      ) : null}
      {mostrarError && error ? (
        <p id={errorId} className="text-small font-medium text-danger">
          {error}
        </p>
      ) : null}
      {aviso ? (
        <p role="status" className="text-small text-danger">
          {aviso}
        </p>
      ) : null}
    </div>
  );
}
