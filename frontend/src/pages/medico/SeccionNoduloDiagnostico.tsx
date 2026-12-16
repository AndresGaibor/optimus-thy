import { Checkbox, Field, Input, Label } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { ErroresFicha, PropsCamposFicha } from './fichaFormulario';
import type { FormularioFicha } from './fichaFormulario';
import {
  BETHESDA,
  COMPOSICIONES,
  ECOGENICIDADES,
  ESTADOS_MALIGNIDAD,
  FOCOS,
  FORMAS,
  HISTOPATOLOGICOS,
  MARGENES,
  OpcionSelect,
  TIRADS,
} from './fichaOpciones';

interface PropsNodulo extends PropsCamposFicha {
  ficha: Ficha | null;
  baseline: FormularioFicha;
  errores: ErroresFicha;
  prefijo: string;
  alternarFoco: (foco: string) => void;
}

function focosIguales(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((foco) => b.includes(foco));
}

function categoriaDePuntaje(puntaje: number): string {
  if (puntaje <= 1) return 'TR1';
  if (puntaje === 2) return 'TR2';
  if (puntaje === 3) return 'TR3';
  if (puntaje <= 6) return 'TR4';
  return 'TR5';
}

/** Características ecográficas registradas y diagnóstico clínico, sin autoridad diagnóstica de IA. */
export function SeccionNoduloDiagnostico({
  valores,
  baseline,
  errores,
  deshabilitado,
  cambiarTexto,
  ficha,
  prefijo,
  alternarFoco,
}: PropsNodulo) {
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
    <>
      <fieldset
        id="ficha-caracteristicas"
        className="flex scroll-mb-24 flex-col gap-4 rounded-card border border-border bg-surface p-4"
      >
        <legend className="px-2 text-base font-semibold text-foreground">
          Características ecográficas
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Tamaño del nódulo (mm)"
            hint="Admite decimales; usa la medición ecográfica."
            error={errores.tamano_nodulo_mm}
          >
            <Input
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
              value={valores.lateralidad}
              onChange={(evento) => cambiarTexto('lateralidad', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <OpcionSelect
            etiqueta="Composición"
            valor={valores.composicion_nodulo}
            opciones={COMPOSICIONES}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('composicion_nodulo', valor)}
          />
          <OpcionSelect
            etiqueta="Ecogenicidad"
            valor={valores.ecogenicidad}
            opciones={ECOGENICIDADES}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('ecogenicidad', valor)}
          />
          <OpcionSelect
            etiqueta="Forma"
            valor={valores.forma_nodulo}
            opciones={FORMAS}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('forma_nodulo', valor)}
          />
          <OpcionSelect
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
                    checked={valores.focos_ecogenicos.includes(foco.valor)}
                    onChange={() => alternarFoco(foco.valor)}
                    disabled={deshabilitado}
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
          <Field
            label="Puntaje calculado"
            hint="Se muestra el valor guardado solo si las cinco características están completas y no cambiaron."
          >
            <Input readOnly value={puntajeVisible} />
          </Field>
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
      </fieldset>

      <fieldset
        id="ficha-diagnostico"
        className="flex scroll-mb-24 flex-col gap-4 rounded-card border border-border bg-surface p-4"
      >
        <legend className="px-2 text-base font-semibold text-foreground">
          Citología y diagnóstico
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <OpcionSelect
            etiqueta="Clasificación citológica Bethesda"
            valor={valores.bethesda}
            opciones={BETHESDA}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('bethesda', valor)}
          />
          <OpcionSelect
            etiqueta="Resultado histopatológico"
            valor={valores.resultado_histopatologico}
            opciones={HISTOPATOLOGICOS}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('resultado_histopatologico', valor)}
          />
          <OpcionSelect
            etiqueta="Estado de malignidad del nódulo"
            valor={valores.estado_malignidad}
            opciones={ESTADOS_MALIGNIDAD}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('estado_malignidad', valor)}
          />
          <Field
            label="Código CIE-10"
            hint="Formato A00 o A00.0. Déjalo vacío si es desconocido o no aplica."
            error={errores.cie10}
          >
            <Input
              maxLength={16}
              autoComplete="off"
              placeholder="A00.0"
              value={valores.cie10}
              onChange={(evento) => cambiarTexto('cie10', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="Tipo de diagnóstico" hint="Categoría del protocolo; opcional.">
            <Input
              maxLength={80}
              autoComplete="off"
              value={valores.tipo_diagnostico}
              onChange={(evento) => cambiarTexto('tipo_diagnostico', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="Tipo de consulta" hint="Categoría del protocolo; opcional.">
            <Input
              maxLength={80}
              autoComplete="off"
              value={valores.tipo_consulta}
              onChange={(evento) => cambiarTexto('tipo_consulta', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
        </div>
        <p className="text-sm text-muted-foreground">
          «Benigno» exige Bethesda II o histopatología benigna; «maligno», Bethesda V o VI o
          histopatología maligna. Si ambas referencias se contradicen, el servidor rechaza el
          guardado.
        </p>
      </fieldset>
    </>
  );
}
