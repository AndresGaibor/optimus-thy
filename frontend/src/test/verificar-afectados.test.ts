import { describe, expect, it } from 'vitest';
import { planificarVerificacion } from '../../scripts/verificar-afectados';

describe('selector de pruebas del frontend', () => {
  it('elige solo los tests que importan la página cambiada', () => {
    const plan = planificarVerificacion(['src/pages/medico/PacientesPage.tsx']);
    expect(plan.reason).toBe('imports');
    expect(plan.tests).toEqual([
      'src/test/pacientes-archivado.test.tsx',
      'src/test/pacientes-fase61.test.tsx',
      'src/test/pacientes-identidad.test.tsx',
      'src/test/pacientes.test.tsx',
    ]);
  });

  it('escala a toda la suite si cambia sesión o mocks compartidos', () => {
    const sesion = planificarVerificacion(['src/session/SessionContext.tsx']);
    const mocks = planificarVerificacion(['src/mocks/handlers.ts']);
    expect(sesion.reason).toBe('compartido');
    expect(mocks.reason).toBe('compartido');
    expect(sesion.tests.length).toBeGreaterThan(50);
  });

  it('no deja un cambio de código sin pruebas si no hay importadores', () => {
    const plan = planificarVerificacion(['src/pages/medico/PaginaSinPruebas.tsx']);
    expect(plan.reason).toBe('sin-pruebas');
    expect(plan.tests.length).toBeGreaterThan(50);
  });
});
