import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import ts from 'typescript';

/** Plan conservador para iteración; nunca sustituye make check ni el CI. */
export type Plan = Readonly<{
  files: readonly string[];
  tests: readonly string[];
  reason: 'compartido' | 'imports' | 'sin-pruebas';
  typecheck: boolean;
}>;
const RAIZ = process.cwd();
const TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const CODIGO = /\.[cm]?[jt]sx?$/;

function dentro(raiz: string, archivo: string): boolean {
  const rel = relative(raiz, archivo);
  return rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel);
}

function gitPaths(raiz: string, args: string[]): string[] {
  const result = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (result.status !== 0)
    throw new Error(
      'No se pudo enumerar el diff de Git: ' +
        (result.stderr || result.error?.message || result.status),
    );
  return result.stdout.split('\0').filter(Boolean);
}

export function archivosGit(raiz = RAIZ): string[] {
  return [
    ...new Set([
      ...gitPaths(raiz, [
        'diff',
        '--name-only',
        '-z',
        '--no-renames',
        '--relative',
        'HEAD',
        '--',
        '.',
      ]),
      ...gitPaths(raiz, ['ls-files', '--others', '--exclude-standard', '-z', '--', '.']),
    ]),
  ].sort();
}

function testsDisponibles(raiz: string): string[] {
  const salida: string[] = [];
  const recorrer = (dir: string) => {
    for (const entrada of readdirSync(dir, { withFileTypes: true })) {
      if (
        entrada.name.startsWith('.') ||
        [
          'node_modules',
          '__screenshots__',
          'dist',
          'catalogo-static',
          'storybook-static',
          'coverage',
          'test-results',
          'playwright-report',
        ].includes(entrada.name)
      )
        continue;
      const ruta = join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (entrada.isFile() && TEST.test(entrada.name)) salida.push(ruta);
    }
  };
  recorrer(raiz);
  return salida.sort();
}

const COMPARTIDOS = [
  'src/AppRoutes.tsx',
  'src/main.tsx',
  'src/session/',
  'src/api/',
  'src/test/setup.ts',
  'src/mocks/',
  'src/styles/',
  'src/design-system/',
  'vite.config.ts',
  'vitest.config.ts',
  'package.json',
  'bun.lock',
  'tsconfig',
  '.storybook/',
];

export function planificarVerificacion(files: readonly string[], raiz = RAIZ): Plan {
  raiz = resolve(raiz);
  const tests = testsDisponibles(raiz);
  const all = (reason: Plan['reason']): Plan => ({
    files,
    tests: tests.map((test) => relative(raiz, test)),
    reason,
    typecheck: true,
  });
  if (files.some((file) => COMPARTIDOS.some((p) => file === p || file.startsWith(p))))
    return all('compartido');
  if (
    !files.length ||
    files.some(
      (file) =>
        !file.startsWith('src/') ||
        !CODIGO.test(file) ||
        !dentro(raiz, resolve(raiz, file)) ||
        !existsSync(resolve(raiz, file)),
    )
  )
    return all('sin-pruebas');

  const config = join(raiz, 'tsconfig.app.json');
  let options: ts.CompilerOptions = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
    jsx: ts.JsxEmit.ReactJSX,
  };
  if (existsSync(config)) {
    const read = ts.readConfigFile(config, ts.sys.readFile);
    if (read.error) return all('sin-pruebas');
    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, raiz);
    if (parsed.errors.length) return all('sin-pruebas');
    options = parsed.options;
  }
  const cache = ts.createModuleResolutionCache(raiz, (p) => p, options);
  const graph = new Map<string, { deps: string[]; uncertain: boolean }>();
  const node = (archivo: string) => {
    const existing = graph.get(archivo);
    if (existing) return existing;
    const source = readFileSync(archivo, 'utf8');
    const specs = new Set(
      ts.preProcessFile(source, true, true).importedFiles.map((x) => x.fileName),
    );
    for (const m of source.matchAll(
      /\b(?:vi|jest)\.(?:mock|doMock|importActual|importMock|unmock)\(\s*['"]([^'"]+)['"]/g,
    ))
      if (m[1]) specs.add(m[1]);
    // Glob, lectura de archivos y carga dinámica no literal son dependencias no estáticas.
    let uncertain =
      /import\.meta\.glob|\bimport\s*\(\s*[^'"\s]|\b(?:vi|jest)\.(?:mock|doMock|importActual|importMock)\(\s*[^'"\s]/.test(
        source,
      );
    const deps: string[] = [];
    for (const spec of specs) {
      if (spec === 'fs' || spec === 'node:fs' || spec === 'node:fs/promises') {
        uncertain = true;
        continue;
      }
      if (spec.startsWith('node:')) continue;
      const target = ts.resolveModuleName(spec, archivo, options, ts.sys, cache).resolvedModule
        ?.resolvedFileName;
      if (!target) {
        // No inferir cobertura si falta un import local o alias.
        if (spec.startsWith('.') || spec.startsWith('@/') || spec.startsWith('~/'))
          uncertain = true;
        continue;
      }
      const abs = resolve(target);
      if (
        dentro(raiz, abs) &&
        !relative(raiz, abs).split('/').includes('node_modules') &&
        CODIGO.test(abs)
      )
        deps.push(abs);
    }
    const entry = { deps, uncertain };
    graph.set(archivo, entry);
    return entry;
  };
  const targets = new Set(files.map((file) => resolve(raiz, file)));
  const covered = new Set<string>();
  const selected = new Set<string>();
  try {
    for (const test of tests) {
      const seen = new Set<string>();
      const pending = [test];
      let hit = false;
      let uncertain = false;
      while (pending.length) {
        const item = pending.pop()!;
        if (seen.has(item)) continue;
        seen.add(item);
        if (targets.has(item)) {
          covered.add(item);
          hit = true;
        }
        const data = node(item);
        uncertain ||= data.uncertain;
        pending.push(...data.deps);
      }
      if (hit || uncertain) selected.add(relative(raiz, test));
    }
  } catch {
    return all('sin-pruebas');
  }
  // Una selección parcial no permite ignorar otro archivo cambiado sin cobertura.
  if (covered.size !== targets.size || !selected.size) return all('sin-pruebas');
  return { files, tests: [...selected].sort(), reason: 'imports', typecheck: true };
}

if ((import.meta as ImportMeta & { main?: boolean }).main === true) {
  try {
    const args = process.argv.slice(2);
    const flags = new Set(['--branch', '--json', '--run', '--tests-only', '--iter']);
    if (args.some((arg) => arg.startsWith('--') && !flags.has(arg)))
      throw new Error('Opción desconocida');
    const explicit = args.filter((arg) => !arg.startsWith('--'));
    const files = args.includes('--branch') || !explicit.length ? archivosGit() : explicit;
    const base = planificarVerificacion(files);
    const plan = { ...base, typecheck: !args.includes('--tests-only') };
    if (args.includes('--json') || !args.includes('--run'))
      console.log(JSON.stringify(plan, null, 2));
    else {
      if (!plan.tests.length)
        throw new Error('No se encontraron pruebas; no se puede acreditar una verificación.');
      if (plan.typecheck) {
        const check = spawnSync(
          'bun',
          ['run', args.includes('--iter') ? 'typecheck:iter' : 'typecheck'],
          { cwd: RAIZ, stdio: 'inherit' },
        );
        if (check.status !== 0) process.exit(check.status ?? 1);
      } else
        console.error(
          'Solo pruebas de iteración: el typecheck y los gates exigidos siguen pendientes si no existe evidencia vigente.',
        );
      const tests = plan.reason === 'imports' ? plan.tests : [];
      const run = spawnSync(
        'bun',
        ['run', 'test', ...(args.includes('--iter') ? ['--maxWorkers=2'] : []), ...tests],
        { cwd: RAIZ, stdio: 'inherit' },
      );
      if (run.status !== 0) process.exit(run.status ?? 1);
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
