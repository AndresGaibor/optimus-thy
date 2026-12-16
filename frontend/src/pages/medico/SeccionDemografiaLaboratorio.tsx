import {
  Field,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { CampoTexto, ErroresFicha, PropsCamposFicha } from './fichaFormulario';
import { fechaLocalHoy } from './fichaFormulario';
import { OpcionSelect, SEXOS } from './fichaOpciones';

interface PropsDemografia extends PropsCamposFicha {
  ficha: Ficha | null;
  errores: ErroresFicha;
  cambiarAntecedente: (valor: '' | 'si' | 'no') => void;
}

interface FilaLaboratorioProps {
  nombre: 'TSH' | 'T3' | 'T4';
  valor: string;
  unidad: string;
  fecha: string;
  errores: ErroresFicha;
  deshabilitado: boolean;
  maximoFecha: string;
  onCambiar: (campo: CampoTexto, valor: string) => void;
}

function FilaLaboratorio({
  nombre,
  valor,
  unidad,
  fecha,
  errores,
  deshabilitado,
  maximoFecha,
  onCambiar,
}: FilaLaboratorioProps) {
  const prefijo = nombre.toLowerCase();
  const campoValor = prefijo as 'tsh' | 't3' | 't4';
  const campoUnidad = `${prefijo}_unidad` as 'tsh_unidad' | 't3_unidad' | 't4_unidad';
  const campoFecha = `${prefijo}_fecha` as 'tsh_fecha' | 't3_fecha' | 't4_fecha';
  return (
    <TableRow>
      <TableHead scope="row">{nombre}</TableHead>
      <TableCell>
        <Field label={`Valor de ${nombre}`} error={errores[campoValor]}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.001"
            min="0"
            value={valor}
            onChange={(evento) => onCambiar(campoValor, evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
      </TableCell>
      <TableCell>
        <Field label={`Unidad de ${nombre}`}>
          <Input
            value={unidad}
            onChange={(evento) => onCambiar(campoUnidad, evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
      </TableCell>
      <TableCell>
        <Field label={`Fecha de toma de ${nombre}`} error={errores[campoFecha]}>
          <Input
            type="date"
            max={maximoFecha}
            value={fecha}
            onChange={(evento) => onCambiar(campoFecha, evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
      </TableCell>
    </TableRow>
  );
}

/** Antecedentes del caso y laboratorio tiroideo como matriz de filas y columnas. */
export function SeccionDemografiaLaboratorio({
  valores,
  errores,
  deshabilitado,
  cambiarTexto,
  ficha,
  cambiarAntecedente,
}: PropsDemografia) {
  const maximoFecha = fechaLocalHoy();

  return (
    <>
      <fieldset
        id="ficha-antecedentes"
        className="flex scroll-mb-24 flex-col gap-4 rounded-card border border-border bg-surface p-4"
      >
        <legend className="px-2 text-base font-semibold text-foreground">Antecedentes</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <dl className="flex flex-col gap-1.5">
            <dt className="text-sm font-medium text-foreground">Edad al registrar el caso</dt>
            <dd className="text-sm text-muted-foreground">
              <output>
                {ficha?.edad_anios !== null && ficha?.edad_anios !== undefined
                  ? `${ficha.edad_anios} años`
                  : 'Sin fecha de nacimiento'}
              </output>
            </dd>
          </dl>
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

      <fieldset
        id="ficha-laboratorio"
        className="flex scroll-mb-24 flex-col gap-4 rounded-card border border-border bg-surface p-4"
      >
        <legend className="px-2 text-base font-semibold text-foreground">Laboratorio</legend>
        <p className="text-small text-muted-foreground">Deja vacío si no se dispone del dato</p>
        <p className="text-small text-muted-foreground">
          La fecha de toma no puede ser posterior a hoy.
        </p>
        <div className="overflow-x-auto">
          <Table caption="Laboratorio tiroideo">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Prueba</TableHead>
                <TableHead scope="col">Valor</TableHead>
                <TableHead scope="col">Unidad</TableHead>
                <TableHead scope="col">Fecha de toma</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <FilaLaboratorio
                nombre="TSH"
                valor={valores.tsh}
                unidad={valores.tsh_unidad}
                fecha={valores.tsh_fecha}
                errores={errores}
                deshabilitado={deshabilitado}
                maximoFecha={maximoFecha}
                onCambiar={cambiarTexto}
              />
              <FilaLaboratorio
                nombre="T3"
                valor={valores.t3}
                unidad={valores.t3_unidad}
                fecha={valores.t3_fecha}
                errores={errores}
                deshabilitado={deshabilitado}
                maximoFecha={maximoFecha}
                onCambiar={cambiarTexto}
              />
              <FilaLaboratorio
                nombre="T4"
                valor={valores.t4}
                unidad={valores.t4_unidad}
                fecha={valores.t4_fecha}
                errores={errores}
                deshabilitado={deshabilitado}
                maximoFecha={maximoFecha}
                onCambiar={cambiarTexto}
              />
            </TableBody>
          </Table>
        </div>
      </fieldset>
    </>
  );
}
