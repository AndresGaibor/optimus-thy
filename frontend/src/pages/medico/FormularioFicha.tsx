import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react';
import { Button, Callout } from '../../design-system';
import type { Ficha } from '../../api/fichas';
import type { CampoTexto, ErroresFicha, FormularioFicha as ValoresFicha } from './fichaFormulario';
import {
  campoDeErrorServidor,
  enfocarCampo,
  seccionDeCampo,
  type SeccionFicha,
} from './fichaSecciones';
import { SeccionesFicha } from './SeccionesFicha';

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
  const [abiertas, setAbiertas] = useState<Record<SeccionFicha, boolean>>({
    antecedentes: true,
    laboratorio: true,
    caracteristicas: true,
    diagnostico: true,
  });
  const camposConError = Object.entries(errores);
  const invalido = camposConError.length > 0;
  const primerCampoError = camposConError[0]?.[0] as keyof ValoresFicha | undefined;
  const primerErrorPrevio = useRef<string | null>(null);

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

  const abrirSeccion = useCallback((seccion: SeccionFicha) => {
    setAbiertas((anteriores) =>
      anteriores[seccion] ? anteriores : { ...anteriores, [seccion]: true },
    );
  }, []);

  const navegarSeccion = (seccion: SeccionFicha, id: string) => {
    abrirSeccion(seccion);
    window.setTimeout(() => {
      const detalle = document.getElementById(id);
      if (!detalle) return;
      if (typeof detalle.scrollIntoView === 'function') {
        detalle.scrollIntoView({ block: 'start' });
      }
      detalle.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
    }, 0);
  };

  useEffect(() => {
    if (!primerCampoError) {
      primerErrorPrevio.current = null;
      return;
    }
    abrirSeccion(seccionDeCampo(primerCampoError));
    if (primerErrorPrevio.current !== primerCampoError) {
      primerErrorPrevio.current = primerCampoError;
      window.setTimeout(() => enfocarCampo(primerCampoError), 0);
    }
  }, [abrirSeccion, primerCampoError]);

  useEffect(() => {
    if (!error) return;
    const campo = campoDeErrorServidor(error);
    if (!campo) return;
    abrirSeccion(seccionDeCampo(campo));
    window.setTimeout(() => enfocarCampo(campo), 0);
  }, [abrirSeccion, error, guardando]);

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (invalido) {
      if (primerCampoError) {
        abrirSeccion(seccionDeCampo(primerCampoError));
        window.setTimeout(() => enfocarCampo(primerCampoError), 0);
      } else {
        resumenRef.current?.focus();
      }
      return;
    }
    if (dirty) void onGuardar();
  };

  const cambiarAbierta = (seccion: SeccionFicha, abierto: boolean) => {
    setAbiertas((anteriores) =>
      anteriores[seccion] === abierto ? anteriores : { ...anteriores, [seccion]: abierto },
    );
  };

  return (
    <form className="flex flex-col gap-4 pb-16" onSubmit={enviar} noValidate>
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-foreground">Datos clínicos del caso</h3>
        <p className="text-sm text-muted-foreground">
          Registra y revisa los datos clínicos asociados a este caso.
        </p>
      </div>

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

      <SeccionesFicha
        onNavegar={navegarSeccion}
        ficha={ficha}
        baseline={baseline}
        valores={valores}
        errores={errores}
        abiertas={abiertas}
        deshabilitado={cerrada || guardando}
        prefijo={prefijo}
        cambiarTexto={cambiarTexto}
        cambiarAntecedente={cambiarAntecedente}
        alternarFoco={alternarFoco}
        onCambiarAbierta={cambiarAbierta}
      />

      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-4 border-t border-border bg-surface py-3">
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
