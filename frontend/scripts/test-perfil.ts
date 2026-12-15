import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';

// One report per actual invocation: concurrent agents never overwrite each other.
const root = join(process.cwd(), '.cache', 'agent-checks', 'vitest');
mkdirSync(root, { recursive: true, mode: 0o700 });
const dir = mkdtempSync(join(root, 'run-'));
const report = join(dir, 'junit.xml');
const args = process.argv.slice(2);
if (args.some((arg) => /^--(?:reporter|outputFile|maxWorkers)(?:[.=]|$)/.test(arg))) {
  console.error('El runner controla reporter, outputFile y maxWorkers.');
  process.exit(2);
}
const result = spawnSync(
  'bun',
  [
    'run',
    'test',
    '--maxWorkers=2',
    '--reporter=default',
    '--reporter=junit',
    '--outputFile.junit=' + report,
    ...args,
  ],
  { stdio: 'inherit' },
);
console.error('Informe JUnit de esta ejecución: ' + report);
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
