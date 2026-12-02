import { describe, expect, it } from 'vitest';
import { normalizarTrabajo } from '../api/trabajos';

describe('normalizarTrabajo', () => {
  it('traduce en_cola de la API a pendiente, que es lo que sigue la interfaz', () => {
    expect(normalizarTrabajo({ id: 't1', estado: 'en_cola' }).estado).toBe('pendiente');
  });

  it('deja intactos los demás estados', () => {
    for (const estado of ['en_proceso', 'completado', 'error'] as const) {
      expect(normalizarTrabajo({ id: 't1', estado }).estado).toBe(estado);
    }
  });
});
