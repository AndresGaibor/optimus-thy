import { Field, Input } from '../../design-system';
import type { ErroresFicha, PropsCamposFicha } from './fichaFormulario';
import { BETHESDA, ESTADOS_MALIGNIDAD, HISTOPATOLOGICOS, OpcionSelect } from './fichaOpciones';

interface PropsDiagnostico extends PropsCamposFicha {
  errores: ErroresFicha;
}

/** Contenido de citología y diagnóstico clínico. */
export function ContenidoDiagnostico({
  valores,
  errores,
  deshabilitado,
  cambiarTexto,
}: PropsDiagnostico) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <OpcionSelect
          id="ficha-bethesda"
          etiqueta="Clasificación citológica Bethesda"
          valor={valores.bethesda}
          opciones={BETHESDA}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('bethesda', valor)}
        />
        <OpcionSelect
          id="ficha-resultado_histopatologico"
          etiqueta="Resultado histopatológico"
          valor={valores.resultado_histopatologico}
          opciones={HISTOPATOLOGICOS}
          deshabilitado={deshabilitado}
          onCambiar={(valor) => cambiarTexto('resultado_histopatologico', valor)}
        />
        <OpcionSelect
          id="ficha-estado_malignidad"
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
            id="ficha-cie10"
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
            id="ficha-tipo_diagnostico"
            maxLength={80}
            autoComplete="off"
            value={valores.tipo_diagnostico}
            onChange={(evento) => cambiarTexto('tipo_diagnostico', evento.target.value)}
            disabled={deshabilitado}
          />
        </Field>
        <Field label="Tipo de consulta" hint="Categoría del protocolo; opcional.">
          <Input
            id="ficha-tipo_consulta"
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
    </div>
  );
}
