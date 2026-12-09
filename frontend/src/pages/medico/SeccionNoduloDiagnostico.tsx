import { Checkbox, Field, Input, Label } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { PropsCamposFicha } from './fichaFormulario';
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
  prefijo: string;
  alternarFoco: (foco: string) => void;
}

/** Características ecográficas, puntaje ACR y resultado diagnóstico de la ficha. */
export function SeccionNoduloDiagnostico({
  valores,
  deshabilitado,
  cambiarTexto,
  ficha,
  prefijo,
  alternarFoco,
}: PropsNodulo) {
  return (
    <>
      <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
        <legend className="px-2 text-base font-semibold text-foreground">
          Nódulo tiroideo y clasificación ACR TI-RADS
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Tamaño del nódulo (mm)"
            hint="Admite decimales; usa la medición ecográfica."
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
            Pueden coexistir varios hallazgos; «ninguno» no se combina con otros.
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
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <OpcionSelect
            etiqueta="Categoría ACR TI-RADS"
            valor={valores.tirads}
            opciones={TIRADS.map((valor) => ({ valor, texto: valor }))}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('tirads', valor)}
          />
          <Field
            label="Puntaje ACR TI-RADS"
            hint="Se calcula con las cinco características; no es editable."
          >
            <Input
              readOnly
              value={
                ficha?.tirads_puntaje !== null && ficha?.tirads_puntaje !== undefined
                  ? String(ficha.tirads_puntaje)
                  : 'Sin calcular'
              }
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
        <legend className="px-2 text-base font-semibold text-foreground">
          Resultados citológicos y diagnósticos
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
