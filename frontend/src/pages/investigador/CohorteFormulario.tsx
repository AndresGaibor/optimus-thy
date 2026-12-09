import { useState, type FormEvent } from 'react';
import { Button, Input } from '../../design-system';
import { Callout } from '../../design-system/components/molecules/Callout';
import { Field } from '../../design-system/components/molecules/Field';
import type { FiltrosCohorte } from '../../api/cohortes';

interface FormularioCohorte {
  nombre: string;
  edad_min: string;
  edad_max: string;
  tirads: string;
  bethesda: string;
  tipo_diagnostico: string;
  desde: string;
  hasta: string;
}

const FORMULARIO_VACIO: FormularioCohorte = {
  nombre: '',
  edad_min: '',
  edad_max: '',
  tirads: '',
  bethesda: '',
  tipo_diagnostico: '',
  desde: '',
  hasta: '',
};

function validar(formulario: FormularioCohorte): { filtros?: FiltrosCohorte; error?: string } {
  const edadMin = formulario.edad_min ? Number(formulario.edad_min) : undefined;
  const edadMax = formulario.edad_max ? Number(formulario.edad_max) : undefined;
  if (edadMin !== undefined && (!Number.isInteger(edadMin) || edadMin < 0 || edadMin > 120)) {
    return { error: 'La edad mínima debe ser un entero entre 0 y 120.' };
  }
  if (edadMax !== undefined && (!Number.isInteger(edadMax) || edadMax < 0 || edadMax > 120)) {
    return { error: 'La edad máxima debe ser un entero entre 0 y 120.' };
  }
  if (edadMin !== undefined && edadMax !== undefined && edadMin > edadMax) {
    return { error: 'La edad mínima no puede superar la edad máxima.' };
  }
  if (formulario.desde && formulario.hasta && formulario.desde > formulario.hasta) {
    return { error: 'La fecha inicial no puede ser posterior a la final.' };
  }
  const tirads = formulario.tirads.trim();
  const bethesda = formulario.bethesda.trim();
  const tipoDiagnostico = formulario.tipo_diagnostico.trim();
  const filtros: FiltrosCohorte = {
    ...(edadMin !== undefined ? { edad_min: edadMin } : {}),
    ...(edadMax !== undefined ? { edad_max: edadMax } : {}),
    ...(tirads ? { tirads } : {}),
    ...(bethesda ? { bethesda } : {}),
    ...(tipoDiagnostico ? { tipo_diagnostico: tipoDiagnostico } : {}),
    ...(formulario.desde ? { desde: formulario.desde } : {}),
    ...(formulario.hasta ? { hasta: formulario.hasta } : {}),
  };
  if (Object.keys(filtros).length === 0) {
    return { error: 'Define al menos un criterio clínico para la cohorte.' };
  }
  return { filtros };
}

interface Props {
  onCrear: (nombre: string, filtros: FiltrosCohorte) => Promise<string | null>;
  onCancelar?: () => void;
}

/** Filtros clínicos que se guardan como cohorte reutilizable. */
export function CohorteFormulario({ onCrear, onCancelar }: Props) {
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  function cambiar(campo: keyof FormularioCohorte, valor: string) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    const nombre = formulario.nombre.trim();
    if (!nombre || nombre.length > 120) {
      setError('El nombre es obligatorio y admite hasta 120 caracteres.');
      return;
    }
    const resultado = validar(formulario);
    if (resultado.error || !resultado.filtros) {
      setError(resultado.error ?? 'Revisa los filtros de la cohorte.');
      return;
    }
    setGuardando(true);
    const fallo = await onCrear(nombre, resultado.filtros);
    setGuardando(false);
    if (fallo) setError(fallo);
  }

  return (
    <form className="space-y-5" onSubmit={(evento) => void enviar(evento)}>
      <Field label="Nombre" hint="Se muestra en el listado y en las métricas.">
        <Input
          maxLength={120}
          value={formulario.nombre}
          onChange={(e) => cambiar('nombre', e.target.value)}
          required
        />
      </Field>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold text-foreground">Criterios clínicos</legend>
        <p className="text-sm text-muted-foreground">
          Define al menos un criterio. Todos son opcionales entre sí y la cohorte queda limitada a
          tu institución.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Edad mínima">
            <Input
              type="number"
              min={0}
              max={120}
              value={formulario.edad_min}
              onChange={(e) => cambiar('edad_min', e.target.value)}
            />
          </Field>
          <Field label="Edad máxima">
            <Input
              type="number"
              min={0}
              max={120}
              value={formulario.edad_max}
              onChange={(e) => cambiar('edad_max', e.target.value)}
            />
          </Field>
          <Field label="TI-RADS" hint="Categoría ecográfica; por ejemplo, 4.">
            <Input
              maxLength={16}
              placeholder="Ej. 4"
              value={formulario.tirads}
              onChange={(e) => cambiar('tirads', e.target.value)}
            />
          </Field>
          <Field label="Bethesda" hint="Categoría citológica; por ejemplo, 5.">
            <Input
              maxLength={16}
              placeholder="Ej. 5"
              value={formulario.bethesda}
              onChange={(e) => cambiar('bethesda', e.target.value)}
            />
          </Field>
          <Field label="Tipo de diagnóstico" hint="Texto libre del registro clínico.">
            <Input
              maxLength={64}
              placeholder="Ej. carcinoma papilar"
              value={formulario.tipo_diagnostico}
              onChange={(e) => cambiar('tipo_diagnostico', e.target.value)}
            />
          </Field>
          <Field label="Desde">
            <Input
              type="date"
              value={formulario.desde}
              onChange={(e) => cambiar('desde', e.target.value)}
            />
          </Field>
          <Field label="Hasta">
            <Input
              type="date"
              value={formulario.hasta}
              onChange={(e) => cambiar('hasta', e.target.value)}
            />
          </Field>
        </div>
      </fieldset>

      {error ? (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancelar ? (
          <Button type="button" variant="secondary" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" loading={guardando}>
          Guardar cohorte
        </Button>
      </div>
    </form>
  );
}
