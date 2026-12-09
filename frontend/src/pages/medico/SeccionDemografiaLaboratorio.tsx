import { Field, Input } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { PropsCamposFicha } from './fichaFormulario';
import { OpcionSelect, SEXOS } from './fichaOpciones';

interface PropsDemografia extends PropsCamposFicha {
  ficha: Ficha | null;
  cambiarAntecedente: (valor: '' | 'si' | 'no') => void;
}

interface FilaLaboratorioProps {
  nombre: string;
  valor: string;
  unidad: string;
  fecha: string;
  deshabilitado: boolean;
  hoy: string;
  onCambiar: (valor: string, campo: 'valor' | 'unidad' | 'fecha') => void;
}

function FilaLaboratorio({
  nombre,
  valor,
  unidad,
  fecha,
  deshabilitado,
  hoy,
  onCambiar,
}: FilaLaboratorioProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label={nombre}>
        <Input
          type="number"
          inputMode="decimal"
          step="0.001"
          min="0"
          value={valor}
          onChange={(evento) => onCambiar(evento.target.value, 'valor')}
          disabled={deshabilitado}
        />
      </Field>
      <Field label={`Unidad de ${nombre}`}>
        <Input
          value={unidad}
          onChange={(evento) => onCambiar(evento.target.value, 'unidad')}
          disabled={deshabilitado}
        />
      </Field>
      <Field label={`Fecha de ${nombre}`} hint="Fecha de la toma; no puede ser futura.">
        <Input
          type="date"
          max={hoy}
          value={fecha}
          onChange={(evento) => onCambiar(evento.target.value, 'fecha')}
          disabled={deshabilitado}
        />
      </Field>
    </div>
  );
}

/** Identificación del paciente y laboratorio tiroideo de la ficha. */
export function SeccionDemografiaLaboratorio({
  valores,
  deshabilitado,
  cambiarTexto,
  ficha,
  cambiarAntecedente,
}: PropsDemografia) {
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <>
      <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
        <legend className="px-2 text-base font-semibold text-foreground">
          Identificación y antecedentes
        </legend>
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
        <legend className="px-2 text-base font-semibold text-foreground">
          Laboratorio tiroideo
        </legend>
        <p className="text-small text-muted-foreground">
          Registra valor, unidad y fecha de cada toma. Deja «Sin registrar» cuando el dato sea
          desconocido o no aplique.
        </p>
        <div className="flex flex-col gap-5">
          <FilaLaboratorio
            nombre="TSH basal"
            valor={valores.tsh}
            unidad={valores.tsh_unidad}
            fecha={valores.tsh_fecha}
            deshabilitado={deshabilitado}
            hoy={hoy}
            onCambiar={(valor, campo) =>
              cambiarTexto(
                campo === 'valor' ? 'tsh' : campo === 'unidad' ? 'tsh_unidad' : 'tsh_fecha',
                valor,
              )
            }
          />
          <FilaLaboratorio
            nombre="T3"
            valor={valores.t3}
            unidad={valores.t3_unidad}
            fecha={valores.t3_fecha}
            deshabilitado={deshabilitado}
            hoy={hoy}
            onCambiar={(valor, campo) =>
              cambiarTexto(
                campo === 'valor' ? 't3' : campo === 'unidad' ? 't3_unidad' : 't3_fecha',
                valor,
              )
            }
          />
          <FilaLaboratorio
            nombre="T4"
            valor={valores.t4}
            unidad={valores.t4_unidad}
            fecha={valores.t4_fecha}
            deshabilitado={deshabilitado}
            hoy={hoy}
            onCambiar={(valor, campo) =>
              cambiarTexto(
                campo === 'valor' ? 't4' : campo === 'unidad' ? 't4_unidad' : 't4_fecha',
                valor,
              )
            }
          />
        </div>
      </fieldset>
    </>
  );
}
