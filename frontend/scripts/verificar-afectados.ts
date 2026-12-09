import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

/**
 * Selector de pruebas por cambio para el frontend.
 *
 * Recorre los tests existentes, resuelve sus imports y ejecuta solo los que
 * tocan los archivos modificados. Los archivos compartidos (sesión, API,
 * arranque, configuración) escalan a la suite completa.
 */
export type Plan = Readonly<{
  files: readonly string[];
  tests: readonly string[];
  reason: 'compartido' | 'imports' | 'sin-pruebas';
  typecheck: boolean;
}>;

const RAIZ = process.cwd();
const SRC = join(RAIZ, 'src');
const TEST = join(SRC, 'test');

function archivosGit(): string[] {
  const resultado = spawnSync('git', ['diff', '--name-only', '--relative', 'HEAD'], {
    cwd: RAIZ,
  });
  return (resultado.stdout ?? '')
    .toString()
    .split('\n')
    .map((linea) => linea.trim())
    .filter(Boolean);
}

function testsDisponibles(): string[] {
  const salida: string[] = [];
  const recorrer = (dir: string) => {
    for (const entrada of readdirSync(dir, { withFileTypes: true })) {
      const ruta = join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (/\.test\.tsx?$/.test(entrada.name)) salida.push(ruta);
    }
  };
  recorrer(TEST);
  return salida;
}

function importa(rutaTest: string, objetivo: string): boolean {
  const fuente = readFileSync(rutaTest, 'utf8');
  const sinExtension = objetivo.replace(/\.(?:tsx?|jsx?)$/, '');
  const base = basename(sinExtension);
  if (!fuente.includes(base) && !fuente.includes(objetivo)) return false;
  const relativos = [...fuente.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1] ?? '');
  for (const especificador of relativos) {
    const candidato = resolve(dirname(rutaTest), especificador).replace(/\.(?:tsx?|jsx?)$/, '');
    if (candidato === sinExtension) return true;
    if (candidato === join(sinExtension, 'index')) return true;
  }
  return false;
}

const COMPARTIDOS = [
  'src/AppRoutes.tsx',
  'src/main.tsx',
  'src/session/',
  'src/api/',
  'src/test/setup.ts',
  'src/mocks/',
  'vite.config.ts',
  'vitest.config.ts',
  'package.json',
];

export function planificarVerificacion(files: readonly string[]): Plan {
  const tests = testsDisponibles();
  const compartido = files.some((file) =>
    COMPARTIDOS.some((prefijo) => file === prefijo || file.startsWith(prefijo)),
  );
  if (compartido) {
    return {
      files,
      tests: tests.map((test) => relative(RAIZ, test)).sort(),
      reason: 'compartido',
      typecheck: true,
    };
  }
  const seleccion = new Set<string>();
  for (const file of files) {
    const abs = resolve(RAIZ, file);
    if (!existsSync(abs) || !/\.(?:tsx?|jsx?)$/.test(file)) continue;
    const mismoNombre = join(dirname(abs), basename(abs).replace(/\.(?:tsx?|jsx?)$/, '.test.tsx'));
    const mismoNombreTs = join(dirname(abs), basename(abs).replace(/\.(?:tsx?|jsx?)$/, '.test.ts'));
    for (const candidato of [mismoNombre, mismoNombreTs]) {
      if (existsSync(candidato)) seleccion.add(relative(RAIZ, candidato));
    }
    if (file.startsWith('src/test/') && /\.test\.tsx?$/.test(file)) seleccion.add(file);
    for (const test of tests) {
      if (importa(test, abs)) seleccion.add(relative(RAIZ, test));
    }
  }
  if (seleccion.size === 0) {
    return {
      files,
      tests: tests.map((test) => relative(RAIZ, test)).sort(),
      reason: 'sin-pruebas',
      typecheck: true,
    };
  }
  return { files, tests: [...seleccion].sort(), reason: 'imports', typecheck: true };
}

const esPrincipal = (import.meta as ImportMeta & { main?: boolean }).main === true;

if (esPrincipal) {
  const files = process.argv.includes('--branch')
    ? archivosGit()
    : process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const plan = planificarVerificacion(files.length > 0 ? files : archivosGit());
  if (process.argv.includes('--json') || !process.argv.includes('--run')) {
    console.log(JSON.stringify(plan, null, 2));
  } else {
    if (plan.typecheck) {
      const check = spawnSync('bun', ['run', 'typecheck'], { cwd: RAIZ, stdio: 'inherit' });
      if (check.status !== 0) process.exit(check.status ?? 1);
    }
    if (plan.tests.length > 0) {
      const run = spawnSync('bunx', ['vitest', 'run', '--project=app', ...plan.tests], {
        cwd: RAIZ,
        stdio: 'inherit',
      });
      if (run.status !== 0) process.exit(run.status ?? 1);
    }
  }
}
