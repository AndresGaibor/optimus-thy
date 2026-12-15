#!/usr/bin/env bun
/**
 * Consulta del catálogo Storybook (envoltorio de la CLI Storybook instalada localmente).
 * Subcomandos: list | show --id <id> | stories --component <ruta> | changed
 * Caché de documentación local por revisión, únicamente con árbol limpio (TTL 10 min).
 * Usa --refresh para forzar consulta; imprime "(cache)" en stderr si sirve caché.
 */

import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TTL_MS = 10 * 60 * 1000;
const AQUÍ = dirname(fileURLToPath(import.meta.url));
const RAÍZ_FRONTEND = resolve(AQUÍ, '..');
const DIR_CACHÉ = join(RAÍZ_FRONTEND, '.cache', 'storybook-consulta');
const BINARIO = join(RAÍZ_FRONTEND, 'node_modules', '.bin', 'storybook');

type Comando = 'list' | 'show' | 'stories' | 'changed';

function uso(): never {
  console.error(
    [
      'Uso: bun scripts/storybook-consulta.ts <comando> [opciones] [--refresh]',
      '  list                         Lista docs del catálogo',
      '  show --id <id>               Muestra documentación por id',
      '  stories --component <ruta>   Historias por archivo de componente',
      '  changed                      Historias afectadas por cambios locales',
    ].join('\n'),
  );
  process.exit(2);
}

function leerOpción(args: string[], nombre: string): string | undefined {
  const idx = args.indexOf(nombre);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

function argsHerramienta(comando: Comando, args: string[]): string[] {
  if (comando === 'list') return ['docs', 'list', '--withStoryIds'];
  if (comando === 'show') {
    const id = leerOpción(args, '--id');
    if (!id) {
      console.error('Falta --id <id>');
      process.exit(2);
    }
    return ['docs', 'show', '--id', id];
  }
  if (comando === 'stories') {
    const ruta = leerOpción(args, '--component');
    if (!ruta) {
      console.error('Falta --component <ruta>');
      process.exit(2);
    }
    const absoluta = resolve(RAÍZ_FRONTEND, ruta);
    return ['stories', 'find-by-component', '--componentPaths', absoluta];
  }
  if (comando === 'changed') return ['stories', 'changed'];
  uso();
}

async function revisionLimpia(): Promise<string | null> {
  const git = (args: string[]) =>
    Bun.spawnSync(['git', ...args], { cwd: RAÍZ_FRONTEND, stdout: 'pipe', stderr: 'pipe' });
  const estado = git(['status', '--porcelain', '--untracked-files=normal']);
  const head = git(['rev-parse', 'HEAD']);
  if (estado.exitCode !== 0 || head.exitCode !== 0 || estado.stdout.toString().trim()) return null;
  const version = await readFile(
    join(RAÍZ_FRONTEND, 'node_modules/storybook/package.json'),
    'utf8',
  );
  return createHash('sha256')
    .update(head.stdout)
    .update(version)
    .update(process.version)
    .digest('hex');
}

function claveCaché(comando: Comando, args: string[], revision: string): string {
  const clave = createHash('sha256')
    .update(revision)
    .update(argsHerramienta(comando, args).join('\0'))
    .digest('hex');
  return `${comando}-${clave}.txt`;
}

async function leerCaché(ruta: string, forzar: boolean): Promise<string | null> {
  if (forzar) return null;
  try {
    const info = await stat(ruta);
    if (Date.now() - info.mtimeMs > TTL_MS) return null;
    return await readFile(ruta, 'utf8');
  } catch {
    return null;
  }
}

async function ejecutar(herramienta: string[]): Promise<{ código: number; salida: string }> {
  const proc = Bun.spawn(
    [BINARIO, 'tools', '--no-attach', '--cwd', RAÍZ_FRONTEND, ...herramienta],
    {
      cwd: RAÍZ_FRONTEND,
      stdout: 'pipe',
      stderr: 'pipe',
      env: process.env,
    },
  );
  const [stdout, stderr, código] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (stderr) process.stderr.write(stderr);
  return { código, salida: stdout };
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const forzar = argv.includes('--refresh');
  const args = argv.filter((a) => a !== '--refresh');
  const comando = args[0] as Comando | undefined;
  if (!comando || !['list', 'show', 'stories', 'changed'].includes(comando)) uso();

  const herramienta = argsHerramienta(comando, args.slice(1));
  // "changed" depends on the current diff and must never serve cached results.
  const revision = comando === 'changed' ? null : await revisionLimpia();
  const rutaCaché = revision ? join(DIR_CACHÉ, claveCaché(comando, args.slice(1), revision)) : null;
  const cacheado = rutaCaché ? await leerCaché(rutaCaché, forzar) : null;
  if (cacheado !== null) {
    process.stderr.write('(cache)\n');
    await new Promise<void>((resolve, reject) => {
      process.stdout.write(cacheado, (error) => (error ? reject(error) : resolve()));
    });
    return;
  }

  const { código, salida } = await ejecutar(herramienta);
  if (código === 0 && rutaCaché && revision === (await revisionLimpia())) {
    await mkdir(DIR_CACHÉ, { recursive: true });
    const temporal = rutaCaché + '.' + randomUUID() + '.tmp';
    await writeFile(temporal, salida, { encoding: 'utf8', mode: 0o600 });
    await rename(temporal, rutaCaché);
  }
  await new Promise<void>((resolve, reject) => {
    process.stdout.write(salida, (error) => (error ? reject(error) : resolve()));
  });
  process.exitCode = código;
}

await main();
