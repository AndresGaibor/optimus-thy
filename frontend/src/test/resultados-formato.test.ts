// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  clasificarResultado,
  partesFechaHora,
  rangoPeriodo,
} from '../pages/medico/resultadosFormato';

describe('formato de resultados institucionales', () => {
  it('presenta la clase como salida de IA, sin tono de diagnóstico', () => {
    expect(clasificarResultado('maligno')).toEqual({
      codigo: 'maligno',
      texto: 'IA: maligno',
      tono: 'neutral',
    });
  });

  it('formatea la fecha y el rango civil en la zona de Guayaquil', () => {
    expect(partesFechaHora('2026-06-10T04:30:00Z')).toMatchObject({
      fecha: '9 jun 2026',
      hora: '23:30',
    });
    expect(rangoPeriodo(7, '2026-06-15')).toEqual({
      desde: '2026-06-09',
      hasta: '2026-06-15',
    });
  });
});
