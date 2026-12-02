import { useId, useRef } from 'react';
import { Button, Label, Textarea } from '../../design-system';
import { insertarVariable, LIMITES } from './plantillaCorreo';
import { VARIABLES } from './plantilla-marcadores';

export interface CorreoEditorHtmlProps {
  valor: string;
  error?: string | undefined;
  /** Muestra el error solo después de interactuar con el editor. */
  mostrarError: boolean;
  deshabilitado: boolean;
  onCambio: (valor: string) => void;
  onTocar: () => void;
}

/**
 * Editor HTML de la plantilla con su barra de variables y contador.
 *
 * ## Cuándo usarlo
 * En el modo HTML del editor, para pegar o ajustar el documento que se envía tal cual.
 * ## Cuándo no usarlo
 * No sirve para el modo Diseño ni para otros correos.
 * ## Anatomía
 * Etiqueta, acciones que insertan cada variable, área monoespaciada con scroll interno, contador
 * de caracteres y aviso de variables.
 * ## Accesibilidad
 * La etiqueta enlaza el área; cada acción tiene nombre accesible y escribe en la selección
 * recordada; Tab conserva su comportamiento nativo y el error se asocia al área.
 * ## Responsive
 * Ocupa el ancho de la columna; el área mantiene 320 px de alto mínimo y desplaza su contenido.
 */
export function CorreoEditorHtml({
  valor,
  error,
  mostrarError,
  deshabilitado,
  onCambio,
  onTocar,
}: CorreoEditorHtmlProps) {
  const id = useId();
  const ayudaId = `${id}-ayuda`;
  const errorId = `${id}-error`;
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const seleccion = useRef({ inicio: valor.length, fin: valor.length });
  const faltaEnlace = !/\{\{\s*enlace\s*\}\}/.test(valor);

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
    [ayudaId, mostrarError && error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id} className="text-small">
          Contenido HTML
        </Label>
        <div className="flex flex-wrap items-center gap-1">
          {VARIABLES.map((fila) => (
            <Button
              key={fila.clave}
              variant="ghost"
              size="sm"
              className="h-7 px-2 font-mono text-small text-brand"
              aria-label={`Insertar la variable ${fila.clave} en el HTML`}
              disabled={deshabilitado}
              onClick={() => insertar(fila.clave)}
            >
              {`{{${fila.clave}}}`}
            </Button>
          ))}
        </div>
      </div>

      <Textarea
        id={id}
        value={valor}
        ref={ref}
        rows={12}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        disabled={deshabilitado}
        aria-describedby={descrito}
        aria-invalid={mostrarError && error ? true : undefined}
        className="min-h-80 font-mono text-small leading-5"
        onSelect={recordar}
        onKeyUp={recordar}
        onClick={recordar}
        onBlur={() => {
          recordar();
          onTocar();
        }}
        onChange={(evento) => onCambio(evento.target.value)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={ayudaId} className="text-small text-muted-foreground">
          Se envía tal cual; la vista previa usa el mismo renderizado que el envío.
        </p>
        <p className="text-small tabular-nums text-muted-foreground">
          {valor.length.toLocaleString('es-EC')} / {LIMITES.html.toLocaleString('es-EC')}
        </p>
      </div>

      {faltaEnlace ? (
        <p role="status" className="text-small text-warning">
          El HTML no incluye {'{{enlace}}'}: revisa que el correo permita restablecer la contraseña.
        </p>
      ) : null}

      {mostrarError && error ? (
        <p id={errorId} className="text-small font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
