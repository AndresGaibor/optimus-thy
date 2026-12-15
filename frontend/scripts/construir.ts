#!/usr/bin/env bun
/**
 * Build del frontend serializado y verificado.
 *
 * Vite escribe `dist/` en sitio. Dos builds concurrentes (deploy, `make check`,
 * CI) dejan una mezcla de chunks de compilaciones distintas: las rutas lazy
 * importan un chunk que la otra compilación borró, y en producción toda la
 * navegación falla con «Hay una versión nueva». El lock evita la mezcla y la
 * verificación impide publicar un `dist/` con importaciones sin archivo.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const BLOQUEO = join(RAIZ, '.build.lock');
const ESPERA_MAXIMA_MS = 10 * 60 * 1000;
const BLOQUEO_CADUCADO_MS = 30 * 60 * 1000;

function dormir(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function tomarBloqueo(): void {
  const inicio = Date.now();
  for (;;) {
    try {
      mkdirSync(BLOQUEO);
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const estado = statSync(BLOQUEO, { throwIfNoEntry: false });
      if (!estado) continue;
      if (Date.now() - estado.mtimeMs > BLOQUEO_CADUCADO_MS) {
        rmSync(BLOQUEO, { recursive: true, force: true });
        continue;
      }
      if (Date.now() - inicio > ESPERA_MAXIMA_MS) {
        throw new Error(`otro build no liberó ${BLOQUEO} en 10 minutos`);
      }
      dormir(500);
    }
  }
}

function ejecutar(comando: string, argumentos: string[]): void {
  const resultado = spawnSync(comando, argumentos, { cwd: RAIZ, stdio: 'inherit' });
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) throw new Error(`${comando} terminó con código ${resultado.status}`);
}

/** Comprueba que el HTML referencia una entrada existente y que ningún chunk importa un archivo ausente. */
function verificar(): void {
  const rutaAssets = join(RAIZ, 'dist', 'assets');
  const html = readFileSync(join(RAIZ, 'dist', 'index.html'), 'utf8');
  const entrada = html.match(/assets\/[A-Za-z0-9_.-]+\.js/)?.[0];
  if (!entrada) throw new Error('dist/index.html no referencia el bundle de entrada');
  const assets = new Set(readdirSync(rutaAssets));
  const nombreEntrada = entrada.slice('assets/'.length);
  if (!assets.has(nombreEntrada)) {
    throw new Error(`la entrada ${entrada} no existe en dist/assets`);
  }
  const rotas: string[] = [];
  for (const archivo of assets) {
    if (!archivo.endsWith('.js')) continue;
    const contenido = readFileSync(join(rutaAssets, archivo), 'utf8');
    for (const coincidencia of contenido.matchAll(/(?:from|import)\s*["'](\.\/[^"']+)["']/g)) {
      const especificador = coincidencia[1];
      if (!especificador) continue;
      const destino = especificador.slice(2).split('?')[0] ?? '';
      if (!assets.has(destino)) rotas.push(`${archivo} → ${especificador}`);
    }
  }
  if (rotas.length > 0) {
    throw new Error(`importaciones sin archivo en dist:\n${rotas.join('\n')}`);
  }
}

tomarBloqueo();
try {
  ejecutar('bun', ['x', 'tsc', '-b']);
  ejecutar('bun', ['x', 'vite', 'build']);
  verificar();
  console.log('dist verificado: entrada e importaciones resuelven');
} finally {
  rmSync(BLOQUEO, { recursive: true, force: true });
}
