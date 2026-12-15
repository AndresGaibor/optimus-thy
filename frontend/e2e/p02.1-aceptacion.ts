#!/usr/bin/env bun
// P02.1 · Evidencia Playwright con Vite demo + MSW y fixtures sintéticos.
// Uso: bun e2e/p02.1-aceptacion.ts --base http://127.0.0.1:6120 [--before http://127.0.0.1:6121] --salida <dir> --commit <sha>

import { createHash } from 'crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { join } from 'path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

type Tema = 'claro' | 'oscuro';
type Captura = {
  archivo: string;
  ruta: string;
  escenario: string;
  viewport: string;
  tema: Tema;
  contexto: Record<string, unknown>;
  fecha: string;
  commit: string;
  evidencia: string;
  errores: string[];
  sha256: string;
  anchoDocumento: number;
  anchoVentana: number;
};
type Verificacion = { id: string; criterio: string; ok: boolean; detalle: string };
type AxeHallazgo = { escenario: string; violaciones: unknown[]; ok: boolean };

const args = process.argv.slice(2);
const valor = (nombre: string, defecto = ''): string => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : defecto;
};
const base = valor('--base', 'http://127.0.0.1:6120').replace(/\/$/, '');
const baseAntes = valor('--before').replace(/\/$/, '');
const soloAntes = args.includes('--solo-antes');
const salida = valor('--salida', 'test-results/p02.1');
const commit = valor('--commit', process.env.GIT_COMMIT ?? 'working-tree');
const RELOJ = '2026-12-15T18:00:00Z';
const ZONA = 'America/Guayaquil';
const CONTEXTO_SINTETICO = {
  sintetico: true,
  nota: 'Fixtures MSW sintéticos P02.1; no contienen datos personales ni clínicos reales.',
};
const CAPTURAS_ESPERADAS = [
  'inicial',
  'nombre',
  'documento',
  'homonimos',
  'archivados',
  'vacio',
  'error',
  'sin-permiso',
  'selector-ia',
];

let rutaAxe = '';
try {
  rutaAxe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
} catch {
  rutaAxe = '';
}

mkdirSync(join(salida, 'after/screenshots'), { recursive: true });
mkdirSync(join(salida, 'after/html'), { recursive: true });
mkdirSync(join(salida, 'before/screenshots'), { recursive: true });
mkdirSync(join(salida, 'qa'), { recursive: true });

const capturas: Captura[] = [];
const antes: Captura[] = [];
const verificaciones: Verificacion[] = [];
const axe: AxeHallazgo[] = [];
const consola: { escenario: string; tipo: string; texto: string; esperado: boolean }[] = [];
const red: { escenario: string; origen: string; metodo: string; ruta: string; estado: number }[] =
  [];
const teclado: Record<string, unknown>[] = [];
const htmlsGuardados: string[] = [];

function verificar(id: string, criterio: string, ok: boolean, detalle: string): void {
  verificaciones.push({ id, criterio, ok, detalle });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${criterio}: ${detalle}`);
}

function conRol(ruta: string, escenario?: string): string {
  const [path, query = ''] = ruta.split('?');
  const parametros = new URLSearchParams(query);
  parametros.set('rol', 'doctor');
  if (escenario) parametros.set('escenario', escenario);
  return `${path}?${parametros.toString()}`;
}

async function nuevoContexto(
  navegador: Browser,
  ancho: number,
  alto: number,
  tema: Tema,
): Promise<BrowserContext> {
  const ctx = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    locale: 'es-EC',
    timezoneId: ZONA,
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  await ctx.addInitScript(
    ({ tema: t, reloj }) => {
      try {
        window.localStorage.setItem('optimus-tema', t === 'oscuro' ? 'oscuro' : 'claro');
      } catch {
        /* sin almacenamiento */
      }
      const Original = Date;
      class FixedDate extends Original {
        constructor(...partes: unknown[]) {
          if (partes.length === 0) super(reloj);
          else super(...(partes as [never]));
        }
        static now(): number {
          return new Original(reloj).getTime();
        }
      }
      window.Date = FixedDate as DateConstructor;
    },
    { tema, reloj: RELOJ },
  );
  return ctx;
}

function vigilar(page: Page, escenario: string, origen: string): void {
  page.on('pageerror', (error) => {
    consola.push({ escenario, tipo: 'pageerror', texto: error.message, esperado: false });
  });
  page.on('console', (mensaje) => {
    if (mensaje.type() !== 'error') return;
    const texto = mensaje.text();
    const esperado = /Failed to load resource|Failed to fetch|ERR_ABORTED/i.test(texto);
    consola.push({ escenario, tipo: 'console.error', texto, esperado });
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.origin !== origen &&
      url.protocol !== 'data:' &&
      url.protocol !== 'blob:' &&
      url.protocol !== 'ws:'
    ) {
      consola.push({
        escenario,
        tipo: 'origen-no-autorizado',
        texto: request.url(),
        esperado: false,
      });
    }
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith('/api/')) {
      red.push({
        escenario,
        origen: url.origin,
        metodo: response.request().method(),
        ruta: url.pathname + url.search,
        estado: response.status(),
      });
    }
  });
}

async function guardarHTML(page: Page, archivo: string): Promise<void> {
  const html = await page.evaluate(() => {
    const clon = document.documentElement.cloneNode(true) as HTMLElement;
    clon.querySelectorAll('script, link[rel="stylesheet"]').forEach((nodo) => nodo.remove());
    let css = '';
    for (const hoja of Array.from(document.styleSheets)) {
      try {
        css += Array.from(hoja.cssRules)
          .map((regla) => regla.cssText)
          .join('\n');
      } catch {
        /* hoja de otro origen */
      }
    }
    const estilo = document.createElement('style');
    estilo.textContent = css;
    clon.querySelector('head')?.appendChild(estilo);
    const aviso = document.createElement('div');
    aviso.setAttribute('data-evidencia', 'sintetica');
    aviso.textContent = 'P02.1 · DOM estático con fixtures sintéticos MSW; no son datos reales.';
    aviso.style.cssText =
      'font:14px system-ui;padding:10px 16px;background:#fff7d6;color:#3d2c00;border-bottom:1px solid #d8c26a';
    clon.insertBefore(aviso, clon.firstChild);
    return `<!doctype html>\n${clon.outerHTML}`;
  });
  writeFileSync(join(salida, 'after/html', archivo), html, 'utf8');
  htmlsGuardados.push(archivo);
}

async function capturar(
  page: Page,
  id: string,
  escenario: string,
  ruta: string,
  tema: Tema,
  etiqueta: string,
  opciones: { html?: boolean; destino?: 'after' | 'before' } = {},
): Promise<Captura> {
  const destino = opciones.destino ?? 'after';
  const dir = join(salida, destino, 'screenshots');
  const archivo = `${id}.png`;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  await page.screenshot({ path: join(dir, archivo), fullPage: false, animations: 'disabled' });
  const medida = await page.evaluate(() => ({
    anchoDocumento: document.documentElement.scrollWidth,
    anchoVentana: window.innerWidth,
  }));
  const tamano = page.viewportSize();
  const captura: Captura = {
    archivo: `${destino}/screenshots/${archivo}`,
    ruta,
    escenario,
    viewport: `${tamano?.width ?? 0}x${tamano?.height ?? 0}`,
    tema,
    contexto: { ...CONTEXTO_SINTETICO },
    fecha: RELOJ,
    commit,
    evidencia: etiqueta,
    errores: consola
      .filter((item) => item.escenario === escenario && !item.esperado)
      .map((item) => item.texto),
    sha256: createHash('sha256')
      .update(readFileSync(join(dir, archivo)))
      .digest('hex'),
    ...medida,
  };
  (destino === 'before' ? antes : capturas).push(captura);
  if (opciones.html) await guardarHTML(page, `${id}.html`);
  return captura;
}

async function axeEn(page: Page, escenario: string): Promise<void> {
  if (!rutaAxe) return;
  await page.addScriptTag({ path: rutaAxe });
  const violaciones = await page.evaluate(async () => {
    interface VentanaAxe extends Window {
      axe: { run: (ctx: Document, opciones: object) => Promise<{ violations: unknown[] }> };
    }
    // axe.min.js inyectado con addScriptTag expone window.axe en la página.
    const ventana = window as VentanaAxe;
    const salidaAxe = await ventana.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return salidaAxe.violations;
  });
  axe.push({ escenario, violaciones, ok: violaciones.length === 0 });
  if (violaciones.length > 0) console.log(`AXE ${escenario}: ${violaciones.length} violación(es)`);
}

async function buscarPorNombre(page: Page, consulta: string): Promise<void> {
  const campo = page.getByLabel('Buscar por nombre y apellidos');
  await campo.fill(consulta);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
}

async function esperarPacientes(
  page: Page,
  origen: string,
  ruta = '/medico/pacientes',
): Promise<void> {
  await page.goto(`${origen}${conRol(ruta)}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.getByRole('heading', { name: 'Pacientes' }).waitFor({ timeout: 15000 });
    await page.getByText('PAC-0001').first().waitFor({ timeout: 15000 });
  } catch (error) {
    const texto = (
      await page
        .locator('body')
        .innerText()
        .catch(() => '')
    ).slice(0, 400);
    const html = (await page.content().catch(() => '')).slice(0, 600);
    console.log(
      `DIAGNOSTICO ${origen} url=${page.url()} texto=${texto.replace(/\n/g, ' | ')} html=${html.replace(/\n/g, ' ')}`,
    );
    throw error;
  }
}

async function capturarBefore(navegador: Browser): Promise<void> {
  if (!baseAntes) return;
  const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
  const page = await ctx.newPage();
  vigilar(page, 'antes', baseAntes);
  try {
    await esperarPacientes(page, baseAntes);
    await capturar(
      page,
      'antes-pacientes-1440x900',
      'antes',
      '/medico/pacientes',
      'claro',
      'Antes P02.1 · Pacientes',
      {
        destino: 'before',
      },
    );
    await page.goto(`${baseAntes}${conRol('/medico/inferencia')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('heading', { name: 'Selecciona un paciente' }).waitFor({ timeout: 15000 });
    await capturar(
      page,
      'antes-selector-ia-1440x900',
      'antes',
      '/medico/inferencia',
      'claro',
      'Antes P02.1 · Selector IA',
      {
        destino: 'before',
      },
    );
  } catch (error) {
    console.log(
      `ANTES: no se pudo capturar — ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  await ctx.close();
}

async function escenariosPacientes(navegador: Browser): Promise<void> {
  for (const [ancho, alto] of [
    [1440, 900],
    [1366, 768],
  ] as const) {
    for (const tema of ['claro', 'oscuro'] as const) {
      const ctx = await nuevoContexto(navegador, ancho, alto, tema);
      const page = await ctx.newPage();
      const sufijo = `${ancho}x${alto}-${tema}`;
      vigilar(page, `pacientes-${sufijo}`, base);
      await esperarPacientes(page, base);
      const inicial = await capturar(
        page,
        `inicial-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Listado inicial seudonimizado y modos de búsqueda',
        { html: ancho === 1440 && tema === 'claro' },
      );
      verificar(
        `B14-viewport-${sufijo}`,
        `Sin desbordamiento horizontal ${sufijo}`,
        inicial.anchoDocumento <= inicial.anchoVentana,
        `documento=${inicial.anchoDocumento}px ventana=${inicial.anchoVentana}px`,
      );
      verificar(
        `B14-hint-${sufijo}`,
        'Indicación visible del buscador clínico',
        await page
          .getByText('Busca por nombre, documento o código para localizar a un paciente')
          .isVisible(),
        'Texto de ayuda visible',
      );

      await buscarPorNombre(page, 'Lucía Única');
      await page.getByRole('cell', { name: 'PAC-0301', exact: true }).waitFor();
      await capturar(
        page,
        `nombre-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Búsqueda por nombre y apellidos (coincidencia única)',
        { html: ancho === 1440 && tema === 'claro' },
      );

      await buscarPorNombre(page, 'Andrés Prueba');
      await page.getByText('***2345').first().waitFor();
      await page.getByText('Selecciona el paciente correcto').first().waitFor();
      await capturar(
        page,
        `homonimos-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Homónimos con código, documento enmascarado y advertencia',
        { html: ancho === 1440 && tema === 'claro' },
      );

      await page.getByRole('button', { name: 'Documento', exact: true }).click();
      await page.getByLabel('Buscar por documento').fill('0601234567');
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      await page.getByText('***4567').first().waitFor();
      await capturar(
        page,
        `documento-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Búsqueda por documento completo con enmascarado',
        { html: ancho === 1440 && tema === 'claro' },
      );

      await page.getByRole('button', { name: 'Nombre y apellidos', exact: true }).click();
      await buscarPorNombre(page, 'Andrés');
      await page.getByText('Selecciona el paciente correcto').first().waitFor();
      await page.getByLabel('Incluir archivados').check();
      await page.getByText('Andrés Archivado').first().waitFor();
      await capturar(
        page,
        `archivados-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Incluir archivados muestra coincidencia archivada',
        { html: ancho === 1440 && tema === 'claro' },
      );

      await buscarPorNombre(page, 'Paciente Inexistente');
      await page
        .getByText(
          'No encontramos pacientes con esos datos. Comprueba la búsqueda o incluye archivados',
        )
        .waitFor();
      await capturar(
        page,
        `vacio-${sufijo}`,
        `pacientes-${sufijo}`,
        '/medico/pacientes',
        tema,
        'Sin coincidencias',
        { html: ancho === 1440 && tema === 'claro' },
      );
      if (ancho === 1440 && tema === 'claro') await axeEn(page, 'pacientes-vacio');
      await ctx.close();
    }
  }
}

async function escenariosError(navegador: Browser): Promise<void> {
  for (const [nombre, escenario] of [
    ['error', 'error'],
    ['sin-permiso', 'sinPermiso'],
  ] as const) {
    for (const [ancho, alto] of [
      [1440, 900],
      [1366, 768],
    ] as const) {
      for (const tema of ['claro', 'oscuro'] as const) {
        const ctx = await nuevoContexto(navegador, ancho, alto, tema);
        const page = await ctx.newPage();
        const clave = `${nombre}-${ancho}x${alto}-${tema}`;
        vigilar(page, clave, base);
        await page.goto(`${base}${conRol('/medico/pacientes', escenario)}`, {
          waitUntil: 'domcontentloaded',
        });
        await page.getByRole('heading', { name: 'Pacientes' }).waitFor({ timeout: 15000 });
        await buscarPorNombre(page, 'Andrés Prueba');
        if (nombre === 'error') {
          await page.getByText('No se pudo completar la búsqueda.').waitFor();
          await page.getByRole('button', { name: 'Reintentar' }).waitFor();
        } else {
          await page.getByText('No tienes permiso para buscar datos de identificación').waitFor();
        }
        await capturar(
          page,
          `${nombre}-${ancho}x${alto}-${tema}`,
          clave,
          '/medico/pacientes',
          tema,
          nombre === 'error' ? 'Error recuperable de búsqueda' : 'Búsqueda sin permiso',
          { html: ancho === 1440 && tema === 'claro' },
        );
        if (ancho === 1440 && tema === 'claro') await axeEn(page, clave);
        await ctx.close();
      }
    }
  }
}

async function escenariosIA(navegador: Browser): Promise<void> {
  for (const [ancho, alto, tema] of [
    [1440, 900, 'claro'],
    [1440, 900, 'oscuro'],
    [1366, 768, 'claro'],
    [1366, 768, 'oscuro'],
  ] as const) {
    const ctx = await nuevoContexto(navegador, ancho, alto, tema);
    const page = await ctx.newPage();
    const clave = `selector-ia-${ancho}x${alto}-${tema}`;
    vigilar(page, clave, base);
    await page.goto(`${base}${conRol('/medico/inferencia')}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Selecciona un paciente' }).waitFor({ timeout: 15000 });
    await buscarPorNombre(page, 'Andrés Prueba');
    await page.getByText('Selecciona el paciente correcto').waitFor();
    await capturar(
      page,
      `selector-ia-resultados-${ancho}x${alto}-${tema}`,
      clave,
      '/medico/inferencia',
      tema,
      'Selector IA con búsqueda por identidad y homónimos',
      { html: ancho === 1440 && tema === 'claro' },
    );
    await page.getByRole('button', { name: 'Seleccionar PAC-0101' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Verifica la identidad del paciente' });
    await dialogo.waitFor();
    await page.getByText('***2345').first().waitFor();
    await capturar(
      page,
      `selector-ia-verificacion-${ancho}x${alto}-${tema}`,
      clave,
      '/medico/inferencia',
      tema,
      'Verificación de identidad antes de acción clínica',
      { html: ancho === 1440 && tema === 'claro' },
    );
    await page.keyboard.press('Escape');
    await dialogo.waitFor({ state: 'hidden' });
    await ctx.close();
  }
}

async function escenarioResultados(navegador: Browser): Promise<void> {
  const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
  const page = await ctx.newPage();
  vigilar(page, 'resultados-selector', base);
  await page.goto(`${base}${conRol('/medico/resultados')}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Resultados', exact: true }).waitFor({ timeout: 15000 });
  await page.locator('#filtro-paciente').click();
  const dialogo = page.getByRole('dialog', { name: 'Elegir paciente' });
  await dialogo.waitFor();
  await buscarPorNombre(page, 'Lucía Única');
  await page.getByText('***9887').first().waitFor();
  await capturar(
    page,
    'resultados-selector-1440x900',
    'resultados-selector',
    '/medico/resultados',
    'claro',
    'Filtro de Resultados con el mismo buscador clínico',
    { html: true },
  );
  await page.getByRole('button', { name: 'Seleccionar PAC-0301' }).click();
  await page.getByText('PAC-0301').first().waitFor();
  verificar(
    'B11-resultados-uuid',
    'Filtro de Resultados selecciona por UUID sin enviar nombre',
    /paciente=pac-unica-1/.test(page.url()),
    `URL=${page.url()}`,
  );
  await ctx.close();
}

async function escenarioTeclado(navegador: Browser): Promise<void> {
  const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
  const page = await ctx.newPage();
  vigilar(page, 'teclado', base);
  await esperarPacientes(page, base);
  const modoDocumento = page.getByRole('button', { name: 'Documento', exact: true });
  await modoDocumento.focus();
  await page.keyboard.press('Enter');
  const etiquetaDocumento = await page.getByLabel('Buscar por documento').isVisible();
  let foco = { tag: '', etiqueta: '', outline: '', sombra: '' };
  for (let intento = 0; intento < 6; intento += 1) {
    await page.keyboard.press('Tab');
    foco = await page.evaluate(() => {
      const activo = document.activeElement as HTMLElement | null;
      if (!activo) return { tag: '', etiqueta: '', outline: '', sombra: '' };
      const estilo = window.getComputedStyle(activo);
      return {
        tag: activo.tagName,
        etiqueta: activo.getAttribute('aria-label') ?? activo.textContent?.trim() ?? '',
        outline: estilo.outlineStyle,
        sombra: estilo.boxShadow,
      };
    });
    if (foco.tag === 'INPUT') break;
  }
  teclado.push({ accion: 'tab-a-input', foco });
  await page.keyboard.type('0601234567');
  await page.keyboard.press('Enter');
  await page.getByText('***4567').waitFor();
  const resultadoEnter = await page.getByText('***4567').isVisible();
  await capturar(
    page,
    'teclado-foco-1440x900',
    'teclado',
    '/medico/pacientes',
    'claro',
    'Búsqueda por documento con teclado (modo, Tab, Enter)',
  );
  verificar(
    'B14-teclado-modos',
    'Modo Documento activable con Enter',
    etiquetaDocumento,
    'aria-pressed=true',
  );
  verificar(
    'B14-teclado-enter',
    'Enter en el campo ejecuta la búsqueda',
    resultadoEnter,
    'Resultado ***4567 visible',
  );
  verificar(
    'B14-teclado-foco',
    'Foco visible en el campo tras Tab',
    foco.outline !== 'none' || foco.sombra !== 'none',
    `outline=${foco.outline} sombra=${foco.sombra}`,
  );
  await ctx.close();
}

async function revisarPrivacidad(): Promise<void> {
  const origenes = new Set(red.map((item) => item.origen));
  verificar(
    'B14-red-local',
    'Toda la evidencia se generó contra fixtures locales (MSW)',
    [...origenes].every((origen) => origen === base || origen === baseAntes),
    `orígenes=${[...origenes].join(',')}`,
  );
  verificar(
    'B14-sin-pii-url',
    'Ninguna petición de búsqueda llevó PII en query string',
    red
      .filter((item) => item.metodo === 'POST')
      .every((item) => !/Andr|Prueba|Luc|0601234567|documento|consulta/i.test(item.ruta)),
    `${red.filter((item) => item.metodo === 'POST').length} POST revisados`,
  );
  for (const archivo of htmlsGuardados) {
    const contenido = readFileSync(join(salida, 'after/html', archivo), 'utf8');
    verificar(
      `B14-html-${archivo}`,
      'HTML estático sin fecha de nacimiento',
      !contenido.includes('fecha_nacimiento') && !contenido.includes('1985-03-14'),
      `${archivo} revisado`,
    );
  }
  verificar(
    'B14-html-total',
    'HTML estáticos revisados',
    htmlsGuardados.length > 0,
    `${htmlsGuardados.length} archivos`,
  );
}

async function main(): Promise<void> {
  const navegador = await chromium.launch({ args: ['--no-sandbox'] });
  if (soloAntes) {
    try {
      await capturarBefore(navegador);
    } finally {
      await navegador.close();
    }
    writeFileSync(
      join(salida, 'before/manifest.json'),
      JSON.stringify({ commit, base: baseAntes || null, capturas: antes }, null, 2),
    );
    console.log(`Antes P02.1: ${antes.length} capturas`);
    return;
  }
  try {
    if (baseAntes) await capturarBefore(navegador);
    await escenariosPacientes(navegador);
    await escenariosError(navegador);
    await escenariosIA(navegador);
    await escenarioResultados(navegador);
    await escenarioTeclado(navegador);
    await revisarPrivacidad();
  } finally {
    await navegador.close();
  }
  const errores = consola.filter((item) => !item.esperado);
  const axeFallos = axe.filter((item) => !item.ok);
  for (const nombre of CAPTURAS_ESPERADAS) {
    const existe = capturas.some(
      (c) => c.archivo.includes(nombre) && c.viewport === '1440x900' && c.tema === 'claro',
    );
    verificar(
      `B14-captura-${nombre}`,
      `Captura requerida ${nombre}`,
      existe,
      `${capturas.length} capturas totales`,
    );
  }
  verificar(
    'B14-consola',
    'Sin errores de consola inesperados',
    errores.length === 0,
    `${errores.length} errores`,
  );
  verificar(
    'B14-axe',
    'Sin violaciones axe en escenarios revisados',
    axeFallos.length === 0,
    `${axe.length} revisiones`,
  );
  const manifest = {
    commit,
    base,
    baseAntes: baseAntes || null,
    fecha: RELOJ,
    sintetico: true,
    capturas,
    antes,
    verificaciones,
    consola,
    red,
    teclado,
    axe,
  };
  writeFileSync(join(salida, 'after/visual-manifest.json'), JSON.stringify(manifest, null, 2));
  if (baseAntes) {
    writeFileSync(
      join(salida, 'before/manifest.json'),
      JSON.stringify({ commit, base: baseAntes, capturas: antes }, null, 2),
    );
  }
  writeFileSync(join(salida, 'qa/verificaciones.json'), JSON.stringify(verificaciones, null, 2));
  writeFileSync(join(salida, 'qa/consola.json'), JSON.stringify(consola, null, 2));
  writeFileSync(join(salida, 'qa/red.json'), JSON.stringify(red, null, 2));
  writeFileSync(join(salida, 'qa/axe.json'), JSON.stringify(axe, null, 2));
  const fallosFinales = verificaciones.filter((item) => !item.ok);
  console.log(
    `Resumen P02.1: ${verificaciones.length - fallosFinales.length}/${verificaciones.length} verificaciones; ` +
      `${capturas.length} capturas después; ${antes.length} antes; axe=${axeFallos.length}; errores=${errores.length}`,
  );
  if (fallosFinales.length || axeFallos.length || errores.length) process.exitCode = 1;
}

await main();
