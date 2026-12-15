// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Inferencia } from '../api/resultados';
import { contextoDelResultado } from '../pages/medico/inferencia/contextoDelResultado';

const anterior = { id: 'anterior', imagen_id: 'img-1' } as Inferencia;
const nuevo = { id: 'nuevo', imagen_id: 'img-1' } as Inferencia;
const base = {
  resultado: anterior,
  historial: [anterior],
  ultimoIntento: { imagenId: 'img-1', resultadosPrevios: ['anterior'] },
  seleccionadaId: 'img-1',
  preparando: false,
};

describe('identificación del resultado en el workspace', () => {
  it('identifica el resultado previo tras un fallo', () => {
    const salida = contextoDelResultado({ ...base, estadoSeleccion: 'error' });
    expect(salida.resultadoPrevio).toBe(true);
    expect(salida.contextoResultado).toContain('falló');
  });
  it('no confunde el fallo anterior con una solicitud nueva', () => {
    const salida = contextoDelResultado({ ...base, estadoSeleccion: 'error', preparando: true });
    expect(salida.contextoResultado).toContain('aún no ha terminado');
  });
  it('marca como histórico el resultado de un trabajo completado sin ID correlacionado', () => {
    const salida = contextoDelResultado({ ...base, estadoSeleccion: 'completado' });
    expect(salida.resultadoPrevio).toBe(true);
    expect(salida.contextoResultado).toBe(
      'No se pudo confirmar qué resultado corresponde a este trabajo.',
    );
  });
  it('no afirma correspondencia con el trabajo si la API no la confirma', () => {
    const salida = contextoDelResultado({
      ...base,
      resultado: nuevo,
      historial: [nuevo, anterior],
      estadoSeleccion: 'completado',
    });
    expect(salida.resultadoPrevio).toBe(true);
    expect(salida.contextoResultado).toBe(
      'No se pudo confirmar qué resultado corresponde a este trabajo.',
    );
  });
  it('confirma solo la inferencia exacta vinculada al trabajo', () => {
    const salida = contextoDelResultado({
      ...base,
      resultado: nuevo,
      historial: [nuevo, anterior],
      estadoSeleccion: 'completado',
      trabajoInferenciaId: 'nuevo',
    });
    expect(salida.resultadoVerificado).toBe(true);
    expect(salida.resultadoPrevio).toBe(false);
    expect(salida.contextoResultado).toBeUndefined();
  });

  it('permite consultar el historial anterior si la inferencia correlacionada ya está cargada', () => {
    const salida = contextoDelResultado({
      ...base,
      resultado: anterior,
      historial: [nuevo, anterior],
      estadoSeleccion: 'completado',
      trabajoInferenciaId: 'nuevo',
    });
    expect(salida.resultadoVerificado).toBe(false);
    expect(salida.resultadoPrevio).toBe(true);
    expect(salida.contextoResultado).toContain('ya existía');
  });

  it('mantiene sin atribuir el resultado de un trabajo legado', () => {
    const salida = contextoDelResultado({
      ...base,
      resultado: anterior,
      estadoSeleccion: 'completado',
      trabajoInferenciaId: null,
    });
    expect(salida.resultadoVerificado).toBe(false);
    expect(salida.contextoResultado).toBe(
      'No se pudo confirmar qué resultado corresponde a este trabajo.',
    );
  });

  it('no arrastra el aviso de otro estudio', () => {
    const otra = { ...anterior, id: 'otro', imagen_id: 'img-2' };
    expect(
      contextoDelResultado({
        ...base,
        resultado: otra,
        historial: [otra],
        seleccionadaId: 'img-2',
        estadoSeleccion: null,
      }),
    ).toEqual({
      resultadoPrevio: false,
      resultadoVerificado: false,
      contextoResultado: undefined,
    });
  });
});
