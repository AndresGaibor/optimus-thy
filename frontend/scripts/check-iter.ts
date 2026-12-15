import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

export type Iteracion = { files: string[]; tests: string[]; write: boolean };
type Paso = { name: string; argv: string[] };

function archivo(root: string, input: string): string {
  if (!input || input.startsWith('-') || isAbsolute(input) || input.split('/').includes('..'))
    throw new Error('Usa una ruta relativa al frontend, sin opciones ni "..".');
  const p = resolve(root, input);
  const rel = relative(root, p);
  if (!/^(src|scripts|e2e)\/.+\.tsx?$/.test(rel) || rel === 'src/api/schema.d.ts')
    throw new Error(
      'El runner solo acepta TS/TSX propios; configuración y generados requieren su gate.',
    );
  if (!existsSync(p) || !statSync(p).isFile() || realpathSync(p) !== p)
    throw new Error('Archivo inexistente o enlace simbólico: ' + rel);
  return rel;
}

export function parsear(args: readonly string[], root = realpathSync(process.cwd())): Iteracion {
  const files = new Set<string>(),
    tests = new Set<string>();
  let write = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--write') {
      write = true;
      continue;
    }
    if (arg === '--test') {
      const test = archivo(root, args[++i] ?? '');
      if (!/\.(test|spec)\.tsx?$/.test(test)) throw new Error('--test exige un archivo de prueba.');
      tests.add(test);
      continue;
    }
    files.add(archivo(root, arg));
  }
  if (!files.size)
    throw new Error('Indica archivos explícitos; nunca se modifica todo el diff de otro agente.');
  return { files: [...files], tests: [...tests], write };
}

export function pasos(plan: Iteracion): Paso[] {
  return [
    {
      name: 'format',
      argv: ['./node_modules/.bin/prettier', plan.write ? '--write' : '--check', ...plan.files],
    },
    { name: 'lint', argv: ['./node_modules/.bin/eslint', ...plan.files] },
    { name: 'typecheck', argv: ['bun', 'run', 'typecheck:iter'] },
    {
      name: 'tests',
      argv: plan.tests.length
        ? ['bun', 'run', 'test:perfil', ...plan.tests]
        : ['bun', 'run', 'test:afectados', '--iter', '--tests-only', ...plan.files],
    },
  ];
}

function cola(log: string): string {
  const fd = openSync(log, 'r');
  try {
    const size = statSync(log).size;
    const buffer = Buffer.alloc(Math.min(size, 8192));
    const n = readSync(fd, buffer, 0, buffer.length, Math.max(0, size - buffer.length));
    return buffer.subarray(0, n).toString('utf8').split('\n').slice(-24).join('\n');
  } finally {
    closeSync(fd);
  }
}

function main(): number {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log(
      'bun run check:iter [--write] <archivos TS/TSX> [--test <test>]...\nPor defecto comprueba formato, lint de archivos, tipos incrementales y pruebas afectadas. --write modifica solo los archivos indicados. --test selecciona una prueba explícita y deja pendiente ampliar cobertura. No sustituye make check/CI.',
    );
    return 0;
  }
  const root = realpathSync(process.cwd());
  const plan = parsear(args, root);
  process.umask(0o077);
  const cache = join(root, '.cache', 'agent-checks', 'iteration');
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  const dir = mkdtempSync(join(cache, 'run-'));
  const started = Date.now();
  function huella(): unknown {
    const r = spawnSync('python3', ['../scripts/verification-receipt.py', 'snapshot', 'frontend'], {
      cwd: root,
      encoding: 'utf8',
    });
    if (r.status !== 0) return null;
    try {
      return JSON.parse(r.stdout);
    } catch {
      return null;
    }
  }
  let sourceBefore: unknown = null;

  const results: { name: string; ms: number; exit_code: number; log: string }[] = [];
  let rc = 0;
  for (const step of pasos(plan)) {
    const log = join(dir, step.name + '.log');
    const fd = openSync(log, 'wx', 0o600);
    const t = Date.now();
    try {
      const r = spawnSync(step.argv[0]!, step.argv.slice(1), {
        cwd: root,
        stdio: ['ignore', fd, fd],
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      });
      rc = r.status ?? 1;
      if (r.error) console.error(step.name + ': ' + r.error.message);
    } finally {
      closeSync(fd);
    }
    const ms = Date.now() - t;
    if (step.name === 'format' && rc === 0) sourceBefore = huella();
    results.push({ name: step.name, ms, exit_code: rc, log });
    console.log(step.name + ' ' + (rc === 0 ? 'OK' : 'FAIL') + ' ' + ms + ' ms');
    if (rc) {
      console.error(cola(log));
      break;
    }
  }
  const report = {
    scope: plan.tests.length ? 'explicit-tests' : 'affected-tests',
    files: plan.files,
    tests: plan.tests,
    format_write: plan.write,
    steps: results,
    exit_code: rc,
    total_ms: Date.now() - started,
    full_gate_pending: true,
    source_before: sourceBefore,
    source_after: huella(),
  };
  const receipt = join(dir, 'receipt.json');
  writeFileSync(receipt, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  console.log(
    JSON.stringify({
      exit_code: rc,
      total_ms: report.total_ms,
      scope: report.scope,
      full_gate_pending: true,
      receipt,
    }),
  );
  return rc;
}
if ((import.meta as ImportMeta & { main?: boolean }).main) {
  try {
    process.exitCode = main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 2;
  }
}
