// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { archivosGit, planificarVerificacion } from '../../scripts/verificar-afectados';

describe('selector de pruebas del frontend', () => {
  it('elige solo los tests que importan la página cambiada', () => {
    const plan = planificarVerificacion(['src/pages/medico/PacientesPage.tsx']);
    expect(plan.reason).toBe('imports');
    expect(plan.tests).toEqual(
      expect.arrayContaining([
        'src/test/pacientes-archivado.test.tsx',
        'src/test/pacientes-fase61.test.tsx',
        'src/test/pacientes-identidad.test.tsx',
        'src/test/pacientes.test.tsx',
      ]),
    );
    expect(plan.tests.length).toBeLessThan(planificarVerificacion(['package.json']).tests.length);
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

describe('dependencias y estados de Git', () => {
  it('incluye dependencias transitivas, tests fuera de src/test, mocks y cambios desconocidos', () => {
    const dir = mkdtempSync(join(tmpdir(), 'selector-'));
    try {
      mkdirSync(join(dir, 'src/test'), { recursive: true });
      mkdirSync(join(dir, 'src/other'), { recursive: true });
      writeFileSync(join(dir, 'src/leaf.ts'), 'export const n = 1;');
      writeFileSync(join(dir, 'src/mid.ts'), "export { n } from './leaf';");
      writeFileSync(join(dir, 'src/test/chain.test.ts'), "import { n } from '../mid';");
      writeFileSync(join(dir, 'src/other/mock.test.ts'), "vi.mock('../leaf');");
      writeFileSync(join(dir, 'src/other/unrelated.spec.ts'), 'const x = 2;');
      writeFileSync(join(dir, 'src/new.ts'), 'export const x = 2;');
      const plan = planificarVerificacion(['src/leaf.ts'], dir);
      expect(plan.reason).toBe('imports');
      expect(plan.tests).toEqual(['src/other/mock.test.ts', 'src/test/chain.test.ts']);
      expect(planificarVerificacion(['src/leaf.ts', 'src/new.ts'], dir).tests.length).toBe(3);
      expect(planificarVerificacion(['src/leaf.ts', 'src/deleted.ts'], dir).tests.length).toBe(3);
      expect(planificarVerificacion(['bun.lock'], dir).reason).toBe('compartido');
      execFileSync('git', ['init', '-q'], { cwd: dir });
      execFileSync(
        'git',
        [
          '-c',
          'user.name=fixture',
          '-c',
          'user.email=fixture@example.invalid',
          'commit',
          '--allow-empty',
          '-qm',
          'base',
        ],
        { cwd: dir },
      );
      expect(archivosGit(dir)).toContain('src/new.ts');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
