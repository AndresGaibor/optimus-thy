import { describe, expect, it } from 'vitest';
import { fichaDemo, historialFichaDemo } from '../mocks/medicos';
import { formularioDesdeFicha, validarFormularioFicha } from '../pages/medico/fichaFormulario';

function puntajeTirads(ficha: NonNullable<typeof fichaDemo.ficha>): number | null {
  const composicion: Record<string, number> = {
    quistico: 0,
    esponjiforme: 0,
    mixto: 1,
    solido: 2,
  };
  const ecogenicidad: Record<string, number> = {
    anecoico: 0,
    hiperecoico: 1,
    isoecoico: 1,
    hipoecoico: 2,
    muy_hipoecoico: 3,
  };
  const forma: Record<string, number> = {
    mas_ancha_que_alta: 0,
    mas_alta_que_ancha: 3,
  };
  const margenes: Record<string, number> = {
    lisos: 0,
    mal_definidos: 0,
    lobulados: 2,
    irregulares: 2,
    extension_extratiroidea: 3,
  };
  const focos: Record<string, number> = {
    ninguno: 0,
    puntiformes: 3,
    macrocalcificaciones: 2,
    calcificaciones_perifericas: 2,
  };
  if (
    !ficha.composicion_nodulo ||
    !ficha.ecogenicidad ||
    !ficha.forma_nodulo ||
    !ficha.margenes_nodulo ||
    !ficha.focos_ecogenicos ||
    ficha.focos_ecogenicos.length === 0
  ) {
    return null;
  }
  const puntosFocos = Math.max(...ficha.focos_ecogenicos.map((foco) => focos[foco] ?? 0));
  return (
    (composicion[ficha.composicion_nodulo] ?? 0) +
    (ecogenicidad[ficha.ecogenicidad] ?? 0) +
    (forma[ficha.forma_nodulo] ?? 0) +
    (margenes[ficha.margenes_nodulo] ?? 0) +
    puntosFocos
  );
}

describe('coherencia de fixtures P03', () => {
  it('la ficha demo válida es coherente con validación, puntaje y soporte diagnóstico', () => {
    const ficha = fichaDemo.ficha;
    expect(ficha).not.toBeNull();
    if (!ficha) return;

    expect(validarFormularioFicha(formularioDesdeFicha(ficha))).toEqual({});
    expect(puntajeTirads(ficha)).toBe(7);
    expect(ficha.tirads_puntaje).toBe(7);
    expect(ficha.tirads).toBe('TR5');
    expect(ficha.bethesda).toBe('V');
    expect(ficha.resultado_histopatologico).toBe('maligno');
    expect(ficha.estado_malignidad).toBe('maligno');
  });

  it('la versión actual del fixture coincide con la mayor versión del historial', () => {
    expect(fichaDemo.version_actual).toBe(
      Math.max(...historialFichaDemo.map((version) => version.version)),
    );
  });
});
