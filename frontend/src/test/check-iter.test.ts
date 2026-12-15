// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsear, pasos } from '../../scripts/check-iter';

describe('runner de iteración', () => {
  it('agrupa los cuatro pasos sin repetir typecheck ni escribir por defecto', () => {
    const plan = { files: ['src/a.ts'], tests: [], write: false };
    const steps = pasos(plan);
    expect(steps.map((s) => s.name)).toEqual(['format', 'lint', 'typecheck', 'tests']);
    expect(steps[0]?.argv).toContain('--check');
    expect(steps[2]?.argv).toEqual(['bun', 'run', 'typecheck:iter']);
    expect(steps[3]?.argv).toContain('--tests-only');
    expect(pasos({ ...plan, write: true, tests: ['src/a.test.ts'] })[3]?.argv).toEqual([
      'bun',
      'run',
      'test:perfil',
      'src/a.test.ts',
    ]);
  });
  it('solo acepta archivos existentes y rutas locales explícitas', () => {
    const root = mkdtempSync(join(tmpdir(), 'optimus-iter-'));
    try {
      mkdirSync(join(root, 'src'));
      writeFileSync(join(root, 'src/a.ts'), 'export {}');
      writeFileSync(join(root, 'src/a.test.ts'), 'export {}');
      symlinkSync(join(root, 'src/a.ts'), join(root, 'src/link.ts'));
      expect(parsear(['src/a.ts', 'src/a.ts', '--test', 'src/a.test.ts'], root)).toEqual({
        files: ['src/a.ts'],
        tests: ['src/a.test.ts'],
        write: false,
      });
      for (const args of [
        [],
        ['--write'],
        ['--fix'],
        ['src/../src/a.ts'],
        ['src/link.ts'],
        ['src/no.ts'],
        ['src/a.ts', '--test', 'src/a.ts'],
      ])
        expect(() => parsear(args, root)).toThrow();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
