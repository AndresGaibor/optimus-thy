import { useId, useRef, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { Button, Callout } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { CampoTexto, ErroresFicha, FormularioFicha as ValoresFicha } from './fichaFormulario';
import { SeccionDemografiaLaboratorio } from './SeccionDemografiaLaboratorio';
import { SeccionNoduloDiagnostico } from './SeccionNoduloDiagnostico';

export interface FormularioFichaProps {
  ficha: Ficha | null;
  baseline: ValoresFicha;
  valores: ValoresFicha;
  errores: ErroresFicha;
  dirty: boolean;
  cerrada: boolean;
  guardando: boolean;
  error: string | null;
  exito: string | null;
  setValores: Dispatch<SetStateAction<ValoresFicha>>;
  onGuardar: () => Promise<boolean>;
}

/** Registro de antecedentes, laboratorio y características clínicas con borrador preservado. */
export function FormularioFicha({
  ficha,
  baseline,
  valores,
  errores,
  dirty,
  cerrada,
  guardando,
  error,
  exito,
  setValores,
  onGuardar,
}: FormularioFichaProps) {
  const prefijo = useId();
  const resumenRef = useRef<HTMLDivElement>(null);
  const camposConError = Object.entries(errores);
  const invalido = camposConError.length > 0;

  const cambiarTexto = (campo: CampoTexto, valor: string) => {
    setValores((anteriores) => ({ ...anteriores, [campo]: valor }));
  };

  const cambiarAntecedente = (valor: '' | 'si' | 'no') => {
    setValores((anteriores) => ({ ...anteriores, antecedente_familiar: valor }));
  };

  const alternarFoco = (foco: string) => {
    setValores((anteriores) => {
      if (foco === 'ninguno') {
        return {
          ...anteriores,
          focos_ecogenicos: anteriores.focos_ecogenicos.includes('ninguno') ? [] : ['ninguno'],
        };
      }
      const sinNinguno = anteriores.focos_ecogenicos.filter((item) => item !== 'ninguno');
      return {
        ...anteriores,
        focos_ecogenicos: sinNinguno.includes(foco)
          ? sinNinguno.filter((item) => item !== foco)
          : [...sinNinguno, foco],
      };
    });
  };

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (invalido) {
      resumenRef.current?.focus();
      return;
    }
    if (dirty) void onGuardar();
  };

  return (
    <form className="flex flex-col gap-4 pb-16" onSubmit={enviar} noValidate>
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-foreground">Datos clínicos del caso</h3>
        <p className="text-sm text-muted-foreground">
          Registra y revisa los datos clínicos asociados a este caso.
        </p>
      </div>

      <nav aria-label="Secciones de la ficha" className="flex flex-wrap gap-2">
        <Button asChild variant="ghost" size="sm">
          <a href="#ficha-antecedentes">Antecedentes</a>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href="#ficha-laboratorio">Laboratorio</a>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href="#ficha-caracteristicas">Características ecográficas</a>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href="#ficha-diagnostico">Citología y diagnóstico</a>
        </Button>
      </nav>

      {cerrada ? (
        <Callout tone="info" role="status">
          La ficha está cerrada. Reábrela para registrar o corregir sus datos.
        </Callout>
      ) : null}
      {error ? (
        <Callout tone="danger" role="alert" title="No se pudo guardar">
          {error}
        </Callout>
      ) : null}
      {exito ? (
        <Callout tone="success" role="status">
          {exito}
        </Callout>
      ) : null}
      {invalido ? (
        <div
          ref={resumenRef}
          className="rounded-card border border-danger/30 bg-danger/10 p-4 text-sm text-foreground"
          role="alert"
          aria-labelledby={`${prefijo}-resumen-errores`}
          tabIndex={0}
        >
          <h4 id={`${prefijo}-resumen-errores`} className="font-semibold">
            Hay campos por corregir
          </h4>
          <ul className="mt-2 list-inside list-disc">
            {camposConError.map(([campo, mensaje]) => (
              <li key={campo}>{mensaje}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <SeccionDemografiaLaboratorio
        valores={valores}
        errores={errores}
        deshabilitado={cerrada || guardando}
        cambiarTexto={cambiarTexto}
        cambiarAntecedente={cambiarAntecedente}
        ficha={ficha}
      />
      <SeccionNoduloDiagnostico
        valores={valores}
        baseline={baseline}
        errores={errores}
        deshabilitado={cerrada || guardando}
        cambiarTexto={cambiarTexto}
        alternarFoco={alternarFoco}
        prefijo={prefijo}
        ficha={ficha}
      />

      <div className="sticky bottom-0 flex items-center justify-between gap-4 border-t border-border bg-surface py-3">
        <p className="text-small text-muted-foreground" role="status">
          {dirty ? 'Hay cambios sin guardar.' : 'Sin cambios pendientes.'}
        </p>
        <Button
          type="submit"
          loading={guardando}
          disabled={!dirty || cerrada || guardando || invalido}
        >
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}
