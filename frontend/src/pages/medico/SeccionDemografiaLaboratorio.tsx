import { Field, Input } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { PropsCamposFicha } from './fichaFormulario';
import { OpcionSelect, SEXOS } from './fichaOpciones';

interface PropsDemografia extends PropsCamposFicha {
  ficha: Ficha | null;
  cambiarAntecedente: (valor: '' | 'si' | 'no') => void;
}

/** Datos demográficos y de laboratorio de la ficha. */
export function SeccionDemografiaLaboratorio({
  valores,
  deshabilitado,
  cambiarTexto,
  ficha,
  cambiarAntecedente,
}: PropsDemografia) {
  return (
    <>
      <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
        <legend className="px-2 text-base font-semibold text-foreground">Datos demográficos</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Edad al incluirse"
            hint="Se calcula en el servidor con la fecha de nacimiento; no es editable."
          >
            <Input
              readOnly
              value={
                ficha?.edad_anios !== null && ficha?.edad_anios !== undefined
                  ? `${ficha.edad_anios} años`
                  : 'Sin fecha de nacimiento'
              }
            />
          </Field>
          <OpcionSelect
            etiqueta="Sexo"
            valor={valores.sexo}
            opciones={SEXOS}
            deshabilitado={deshabilitado}
            onCambiar={(valor) => cambiarTexto('sexo', valor)}
          />
          <OpcionSelect
            etiqueta="Antecedente familiar de cáncer tiroideo"
            valor={valores.antecedente_familiar}
            opciones={[
              { valor: 'si', texto: 'Sí' },
              { valor: 'no', texto: 'No' },
            ]}
            deshabilitado={deshabilitado}
            vacio="Sin registrar"
            onCambiar={(valor) =>
              cambiarAntecedente(valor === 'si' ? 'si' : valor === 'no' ? 'no' : '')
            }
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
        <legend className="px-2 text-base font-semibold text-foreground">Laboratorio</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="TSH basal">
            <Input
              type="number"
              inputMode="decimal"
              step="0.001"
              min="0"
              value={valores.tsh}
              onChange={(evento) => cambiarTexto('tsh', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="Unidad de TSH">
            <Input
              value={valores.tsh_unidad}
              onChange={(evento) => cambiarTexto('tsh_unidad', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="T3">
            <Input
              type="number"
              inputMode="decimal"
              step="0.001"
              min="0"
              value={valores.t3}
              onChange={(evento) => cambiarTexto('t3', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="Unidad de T3">
            <Input
              value={valores.t3_unidad}
              onChange={(evento) => cambiarTexto('t3_unidad', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="T4">
            <Input
              type="number"
              inputMode="decimal"
              step="0.001"
              min="0"
              value={valores.t4}
              onChange={(evento) => cambiarTexto('t4', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
          <Field label="Unidad de T4">
            <Input
              value={valores.t4_unidad}
              onChange={(evento) => cambiarTexto('t4_unidad', evento.target.value)}
              disabled={deshabilitado}
            />
          </Field>
        </div>
      </fieldset>
    </>
  );
}
