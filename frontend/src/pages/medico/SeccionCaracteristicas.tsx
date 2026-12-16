import { Checkbox, Field, Input, Label } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { ErroresFicha, PropsCamposFicha, FormularioFicha } from './fichaFormulario';
import { categoriaDePuntaje, focosIguales } from './fichaTirads';
import {
  COMPOSICIONES,
  ECOGENICIDADES,
  FOCOS,
  FORMAS,
  MARGENES,
  OpcionSelect,
  TIRADS,
} from './fichaOpciones';

interface PropsCaracteristicas extends PropsCamposFicha {
  ficha: Ficha | null;
  baseline: FormularioFicha;
  errores: ErroresFicha;
  prefijo: string;
  alternarFoco: (foco: string) => void;
}

/** Características ecográficas registradas, sin autoridad diagnóstica de IA. */
export function ContenidoCaracteristicas({
  valores,
  baseline,
  errores,
  deshabilitado,
  cambiarTexto,
  ficha,
  prefijo,
  alternarFoco,
}: PropsCaracteristicas) {
  const cambiosCaracteristicas =
    baseline.composicion_nodulo !== valores.composicion_nodulo ||
    baseline.ecogenicidad !== valores.ecogenicidad ||
    baseline.forma_nodulo !== valores.forma_nodulo ||
    baseline.margenes_nodulo !== valores.margenes_nodulo ||
    !focosIguales(baseline.focos_ecogenicos, valores.focos_ecogenicos);
  const caracteristicasCompletas = Boolean(
    valores.composicion_nodulo &&
    valores.ecogenicidad &&
    valores.forma_nodulo &&
    valores.margenes_nodulo &&
    valores.focos_ecogenicos.length > 0,
  );
  const puntajeRegistrado = ficha?.tirads_puntaje;
  const puntajeActual =
    !cambiosCaracteristicas &&
    caracteristicasCompletas &&
    puntajeRegistrado !== null &&
    puntajeRegistrado !== undefined
      ? puntajeRegistrado
      : null;
  const puntajeAnterior =
    baseline.composicion_nodulo &&
    baseline.ecogenicidad &&
    baseline.forma_nodulo &&
    baseline.margenes_nodulo &&
    baseline.focos_ecogenicos.length > 0 &&
    puntajeRegistrado !== null &&
    puntajeRegistrado !== undefined
      ? puntajeRegistrado
      : null;
  const puntajeVisible = cambiosCaracteristicas
    ? 'Pendiente de recalcular al guardar'
    : !caracteristicasCompletas
      ? 'Datos incompletos; puntaje no disponible'
      : puntajeActual === null
        ? 'Sin calcular'
        : String(puntajeActual);
  const categoriaPuntajeAnterior =
    puntajeAnterior === null ? null : categoriaDePuntaje(puntajeAnterior);
  const discrepancia =
    categoriaPuntajeAnterior !== null &&
    valores.tirads !== '' &&
    categoriaPuntajeAnterior !== valores.tirads;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Tamaño del nódulo (mm)"
          hint="Admite decimales; usa la medición ecográfica."
          error={errores.tamano_nodulo_mm}
        >
          <Input
            id="ficha-tamano_nodulo_mm"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0"
            value={valores.tamano_nodulo_mm}
            onChange={(evento) => cambiarTexto('tamano_nodulo_mm', evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
        <Field label="Lateralidad">
          <Input
            id="ficha-lateralidad"
            value={valores.lateralidad}
            onChange={(evento) => cambiarTexto('lateralidad', evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
        <OpcionSelect
          id="ficha-composicion_nodulo"
          etiqueta="Composición"
          valor={valores.composicion_nodulo}
          opciones={COMPOSICIONES}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('composicion_nodulo', valor)}
        />
        <OpcionSelect
          id="ficha-ecogenicidad"
          etiqueta="Ecogenicidad"
          valor={valores.ecogenicidad}
          opciones={ECOGENICIDADES}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('ecogenicidad', valor)}
        />
        <OpcionSelect
          id="ficha-forma_nodulo"
          etiqueta="Forma"
          valor={valores.forma_nodulo}
          opciones={FORMAS}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('forma_nodulo', valor)}
        />
        <OpcionSelect
          id="ficha-margenes_nodulo"
          etiqueta="Márgenes"
          valor={valores.margenes_nodulo}
          opciones={MARGENES}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('margenes_nodulo', valor)}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">Focos ecogénicos</legend>
        <p className="text-sm text-muted-foreground">
          Pueden coexistir varios hallazgos; «ninguno» no se combina con otros. Sin selección
          significa que no se registró el dato.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {FOCOS.map((foco) => {
            const id = `${prefijo}-foco-${foco.valor}`;
            return (
              <div key={foco.valor} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  data-campo="focos_ecogenicos"
                  checked={valores.focos_ecogenicos.includes(foco.valor)}
                  onChange={() => alternarFoco(foco.valor)}
                  disabled={deshabilitado}
                  aria-invalid={errores.focos_ecogenicos ? true : undefined}
                />
                <Label htmlFor={id}>{foco.texto}</Label>
              </div>
            );
          })}
        </div>
        {errores.focos_ecogenicos ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {errores.focos_ecogenicos}
          </p>
        ) : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <OpcionSelect
            id="ficha-tirads"
            etiqueta="Categoría TI-RADS registrada"
            valor={valores.tirads}
            opciones={TIRADS.map((valor) => ({ valor, texto: valor }))}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('tirads', valor)}
          />
          <p className="text-small text-muted-foreground">
            Clasificación registrada por el profesional, independiente de la salida de IA.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Field
            label="Puntaje calculado"
            hint="Se muestra el valor guardado solo si las cinco características están completas y no cambiaron."
          >
            <Input id="ficha-tirads_puntaje" readOnly value={puntajeVisible} />
          </Field>
          <p className="text-small text-muted-foreground">
            Regla vigente pendiente de validación clínica (P03-B19); no se recalcula en fichas
            históricas al editar campos ajenos a las características.
          </p>
        </div>
      </div>
      {discrepancia ? (
        <p
          className="rounded-card border border-warning/30 bg-warning/10 p-3 text-sm text-foreground"
          role="status"
        >
          La categoría registrada ({valores.tirads}) no coincide con el puntaje guardado
          anteriormente ({puntajeAnterior} puntos, {categoriaPuntajeAnterior}). La categoría no se
          modificó.
        </p>
      ) : null}
    </div>
  );
}
