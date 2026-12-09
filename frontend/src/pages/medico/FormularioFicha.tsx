import { useEffect, useId, useState } from 'react';
import { Button, Callout } from '../../design-system';
import type { CambiosFicha, Ficha } from '../../api/fichas';
import {
  construirCambios,
  formularioDesdeFicha,
  type CampoTexto,
  type FormularioFicha as ValoresFicha,
} from './fichaFormulario';
import { SeccionDemografiaLaboratorio } from './SeccionDemografiaLaboratorio';
import { SeccionNoduloDiagnostico } from './SeccionNoduloDiagnostico';

export interface FormularioFichaProps {
  ficha: Ficha | null;
  cerrada: boolean;
  guardando: boolean;
  error: string | null;
  exito: string | null;
  onGuardar: (cambios: CambiosFicha) => void;
}

/** Registro y corrección de las variables clínicas y demográficas de la ficha. */
export function FormularioFicha({
  ficha,
  cerrada,
  guardando,
  error,
  exito,
  onGuardar,
}: FormularioFichaProps) {
  const prefijo = useId();
  const [valores, setValores] = useState<ValoresFicha>(() => formularioDesdeFicha(ficha));
  const [inicial, setInicial] = useState<ValoresFicha>(() => formularioDesdeFicha(ficha));
  const [sinCambios, setSinCambios] = useState(false);

  useEffect(() => {
    const siguiente = formularioDesdeFicha(ficha);
    setValores(siguiente);
    setInicial(siguiente);
    setSinCambios(false);
  }, [ficha]);

  const deshabilitado = cerrada || guardando;

  const cambiarTexto = (campo: CampoTexto, valor: string) => {
    setValores((anteriores) => ({ ...anteriores, [campo]: valor }));
    setSinCambios(false);
  };

  const cambiarAntecedente = (valor: '' | 'si' | 'no') => {
    setValores((anteriores) => ({ ...anteriores, antecedente_familiar: valor }));
    setSinCambios(false);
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
    setSinCambios(false);
  };

  const enviar = () => {
    const cambios = construirCambios(inicial, valores);
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    onGuardar(cambios);
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar();
      }}
      noValidate
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-foreground">Variables clínicas</h2>
          <p className="text-sm text-muted-foreground">
            Registra los datos del protocolo. Cada guardado conserva una versión en el historial.
          </p>
        </div>
        <Button type="submit" loading={guardando} disabled={cerrada}>
          Guardar ficha
        </Button>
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
      {sinCambios ? (
        <Callout tone="info" role="status">
          No hay cambios que guardar.
        </Callout>
      ) : null}

      <SeccionDemografiaLaboratorio
        valores={valores}
        deshabilitado={deshabilitado}
        cambiarTexto={cambiarTexto}
        cambiarAntecedente={cambiarAntecedente}
        ficha={ficha}
      />
      <SeccionNoduloDiagnostico
        valores={valores}
        deshabilitado={deshabilitado}
        cambiarTexto={cambiarTexto}
        alternarFoco={alternarFoco}
        prefijo={prefijo}
        ficha={ficha}
      />
    </form>
  );
}
