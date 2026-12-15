#!/usr/bin/env bun
// Laboratorio P02: Vite loopback + MSW (VITE_MSW=demo VITE_API_URL=/api) + Playwright.
// Capturas antes/después, DOM estático etiquetado, axe, contraste, teclado y mediciones.
// Uso: bun e2e/p02-aceptacion.ts --base http://127.0.0.1:6116 --before http://127.0.0.1:6115 --salida <dir> --commit <sha>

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
  fullPage: boolean;
  sha256: string;
  anchoDocumento: number;
  anchoVentana: number;
};
type Verificacion = { id: string; criterio: string; ok: boolean; detalle: string };
type HallazgoAxe = { escenario: string; url: string; violaciones: unknown[]; ok: boolean };

const rutaAxe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const args = process.argv.slice(2);
const valor = (nombre: string, defecto = ''): string => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : defecto;
};
const base = valor('--base', 'http://127.0.0.1:6116').replace(/\/$/, '');
const baseAntes = valor('--before');
const salida = valor('--salida', 'test-results/p02');
const commit = valor('--commit', process.env.GIT_COMMIT ?? 'working-tree');
const RELOJ = '2026-12-15T17:00:00Z';
const ZONA = 'America/Guayaquil';
const CONTEXTO_SINTETICO = {
  sintetico: true,
  paciente: 'PAC-0001',
  caso: 'CASO-0001',
  imagen: 'img-1',
  inferencia: 'inf-1',
  nodulo: 1,
  nota: 'Patrones geométricos y fixtures MSW; no son datos clínicos reales.',
};

mkdirSync(join(salida, 'before/screenshots'), { recursive: true });
mkdirSync(join(salida, 'after/screenshots'), { recursive: true });
mkdirSync(join(salida, 'after/html'), { recursive: true });
mkdirSync(join(salida, 'qa'), { recursive: true });

const capturas: Captura[] = [];
const antesCapturas: Captura[] = [];
const verificaciones: Verificacion[] = [];
const axe: HallazgoAxe[] = [];
const consola: { escenario: string; tipo: string; texto: string; esperado: boolean }[] = [];
const solicitudes: { escenario: string; url: string; metodo: string; estado: number | null }[] = [];
const fallosRed: { escenario: string; url: string; error: string }[] = [];
const mediciones: Record<string, unknown>[] = [];
const contexto: Record<string, unknown> = { ...CONTEXTO_SINTETICO };

function verificar(id: string, criterio: string, ok: boolean, detalle: string): void {
  verificaciones.push({ id, criterio, ok, detalle });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${criterio}: ${detalle}`);
}

function conRol(ruta: string): string {
  const [path, query = ''] = ruta.split('?');
  return `${path}?${query ? `${query}&` : ''}rol=doctor`;
}

async function nuevoContexto(
  navegador: Browser,
  ancho: number,
  alto: number,
  tema: Tema,
  escala = 1,
): Promise<BrowserContext> {
  const ctx = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: escala,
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
          else super(...(partes as [string]));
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

function vigilar(page: Page, escenario: string, origenPermitido = base): void {
  const origenes = new Set([base, origenPermitido]);
  page.on('pageerror', (error) => {
    consola.push({ escenario, tipo: 'pageerror', texto: error.message, esperado: false });
  });
  page.on('console', (mensaje) => {
    if (mensaje.type() !== 'error') return;
    const texto = mensaje.text();
    const esperado = /Failed to load resource|Failed to fetch/i.test(texto);
    consola.push({ escenario, tipo: 'console.error', texto, esperado });
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!origenes.has(url.origin) && url.protocol !== 'data:' && url.protocol !== 'blob:') {
      fallosRed.push({ escenario, url: request.url(), error: 'origen no autorizado' });
    }
  });
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    if (url.origin === base && /\/api\//.test(url.pathname)) {
      const error = request.failure()?.errorText ?? 'sin detalle';
      // La cancelación de StrictMode y los escenarios controlados se registran sin ocultar el resto.
      fallosRed.push({ escenario, url: url.pathname + url.search, error });
    }
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      solicitudes.push({
        escenario,
        url: url.pathname + url.search,
        metodo: response.request().method(),
        estado: response.status(),
      });
    }
  });
}

async function medir(page: Page) {
  return page.evaluate(() => ({
    anchoDocumento: document.documentElement.scrollWidth,
    anchoVentana: window.innerWidth,
  }));
}

async function guardarHTML(page: Page, id: string): Promise<void> {
  const html = await page.evaluate(
    async ({ nota, baseUrl }) => {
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
      const originales = Array.from(document.images);
      const copias = Array.from(clon.querySelectorAll('img'));
      const dataUrls = new Map<number, string>();
      for (let i = 0; i < originales.length; i += 1) {
        const src = originales[i]?.currentSrc || originales[i]?.src || '';
        if (!src) continue;
        try {
          const respuesta = await fetch(src);
          const blob = await respuesta.blob();
          const dataUrl = await new Promise<string>((resolve) => {
            const lector = new FileReader();
            lector.onload = () => resolve(String(lector.result));
            lector.onerror = () => resolve(src);
            lector.readAsDataURL(blob);
          });
          dataUrls.set(i, dataUrl);
        } catch {
          dataUrls.set(i, src);
        }
      }
      copias.forEach((img, i) => {
        const original = originales[i];
        if (original?.alt) img.setAttribute('alt', original.alt);
        const data = dataUrls.get(i);
        if (data) img.setAttribute('src', data);
        img.removeAttribute('srcset');
      });
      clon.querySelectorAll('a[href]').forEach((a) => {
        const href = a.getAttribute('href') ?? '';
        if (href.startsWith('/')) a.setAttribute('href', `${baseUrl}${href}`);
      });
      const estilo = document.createElement('style');
      estilo.textContent = css;
      const aviso = document.createElement('div');
      aviso.setAttribute('data-evidencia', 'estatico');
      aviso.textContent = `${nota} · DOM estático congelado; las imágenes son patrones sintéticos embebidos.`;
      aviso.style.cssText =
        'font:14px system-ui;padding:10px 16px;background:#fff7d6;color:#3d2c00;border-bottom:1px solid #d8c26a';
      const head = clon.querySelector('head');
      if (head) head.appendChild(estilo);
      clon.insertBefore(aviso, clon.firstChild);
      return `<!doctype html>\n${clon.outerHTML}`;
    },
    { nota: 'Evidencia P02 · DOM estático (no es app interactiva)', baseUrl: base },
  );
  writeFileSync(join(salida, 'after/html', `${id}.html`), html, 'utf8');
}

async function capturar(
  page: Page,
  id: string,
  escenario: string,
  ruta: string,
  tema: Tema,
  etiqueta: string,
  opciones: { fullPage?: boolean; html?: boolean; destino?: 'after' | 'before' } = {},
): Promise<Captura> {
  const destino = opciones.destino ?? 'after';
  const dir = join(salida, destino, 'screenshots');
  const archivo = `${id}.png`;
  const fullPage = false;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(40);
  await page.screenshot({ path: join(dir, archivo), fullPage, animations: 'disabled' });
  const { anchoDocumento, anchoVentana } = await medir(page);
  const tamano = page.viewportSize();
  const captura: Captura = {
    archivo: `${destino}/screenshots/${archivo}`,
    ruta,
    escenario,
    viewport: `${tamano?.width ?? 0}x${tamano?.height ?? 0}`,
    tema,
    contexto: { ...contexto, ...CONTEXTO_SINTETICO },
    fecha: RELOJ,
    commit,
    evidencia: `${etiqueta}; captura Playwright real con Vite+MSW`,
    errores: consola
      .filter((item) => item.escenario === escenario && !item.esperado)
      .map((item) => item.texto),
    fullPage,
    sha256: createHash('sha256')
      .update(readFileSync(join(dir, archivo)))
      .digest('hex'),
    anchoDocumento,
    anchoVentana,
  };
  (destino === 'before' ? antesCapturas : capturas).push(captura);
  if (opciones.html) await guardarHTML(page, id);
  return captura;
}

async function axeEn(page: Page, escenario: string): Promise<void> {
  await page.addScriptTag({ path: rutaAxe });
  const resultado = await page.evaluate(async () => {
    const motor = (
      window as unknown as {
        axe: { run: (ctx: Document, opciones: object) => Promise<{ violations: unknown[] }> };
      }
    ).axe;
    const salida = await motor.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return salida.violations;
  });
  axe.push({ escenario, url: page.url(), violaciones: resultado, ok: resultado.length === 0 });
  if (resultado.length > 0) {
    console.log(`AXE ${escenario}: ${resultado.length} violación(es)`);
  }
}

async function esperarHabilitado(page: Page, nombre: string): Promise<void> {
  const boton = page.getByRole('button', { name: nombre });
  await boton.waitFor({ state: 'visible' });
  for (let i = 0; i < 80; i += 1) {
    if (await boton.isEnabled()) return;
    await page.waitForTimeout(50);
  }
  throw new Error(`El botón «${nombre}» no se habilitó.`);
}

async function capturarAntes(navegador: Browser): Promise<void> {
  if (!baseAntes) return;
  const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
  const page = await ctx.newPage();
  vigilar(page, 'antes', baseAntes);
  const rutas: Array<{ id: string; ruta: string; espera: string; full?: boolean }> = [
    { id: 'pacientes-1440x900', ruta: '/medico/pacientes', espera: 'Pacientes', full: true },
    { id: 'resultados-1440x900', ruta: '/medico/resultados', espera: 'Resultados', full: true },
    { id: 'selector-1440x900', ruta: '/medico/inferencia', espera: 'Análisis de IA', full: true },
    {
      id: 'workspace-1440x900',
      ruta: '/medico/pacientes/pac-001/inferencia',
      espera: 'Análisis de IA',
      full: true,
    },
  ];
  for (const item of rutas) {
    try {
      await page.goto(`${baseAntes}${conRol(item.ruta)}`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: item.espera }).first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(300);
      await capturar(page, item.id, 'antes', item.ruta, 'claro', 'Línea base antes de P02', {
        fullPage: item.full,
        destino: 'before',
      });
    } catch (error) {
      console.log(
        `ANTES ${item.id}: no se pudo capturar — ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  await ctx.close();
}

async function flujoDespues(navegador: Browser): Promise<void> {
  // 1. Pacientes: escritorio, tema oscuro y estados.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'pacientes');
    await page.goto(`${base}${conRol('/medico/pacientes')}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Pacientes' }).waitFor();
    const tabla = page.getByRole('table', { name: 'Pacientes registrados' });
    await tabla.getByText('PAC-0001').waitFor();
    const cabeceras = await tabla.getByRole('columnheader').allTextContents();
    verificar(
      'C10',
      'Encabezados de pacientes consistentes en sentence case',
      cabeceras.join('|').includes('Código de paciente') &&
        cabeceras.join('|').includes('Acciones'),
      `Cabeceras: ${cabeceras.join(' | ')}`,
    );
    const disparador = page.getByRole('button', { name: 'Abrir ficha de PAC-0001' });
    await disparador.click();
    const dialogo = page.getByRole('dialog', { name: 'Detalle del paciente' });
    await dialogo.getByRole('heading', { name: 'Detalle del paciente' }).waitFor();
    verificar(
      'C05',
      'El código abre el detalle con semántica accessible',
      true,
      'Diálogo Detalle del paciente visible',
    );
    await page.keyboard.press('Escape');
    await dialogo.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('aria-label') === 'Abrir ficha de PAC-0001',
    );
    verificar(
      'C05',
      'Foco vuelve al código al cerrar el detalle',
      true,
      'activeElement es el botón del código',
    );
    await capturar(
      page,
      'pacientes-1440x900',
      'pacientes',
      '/medico/pacientes',
      'claro',
      'Listado normal de pacientes',
      { fullPage: true, html: true },
    );
    await axeEn(page, 'pacientes');
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(150);
    await capturar(
      page,
      'pacientes-1366x768',
      'pacientes',
      '/medico/pacientes',
      'claro',
      'Pacientes 1366',
    );
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(150);
    await capturar(
      page,
      'pacientes-1920x1080',
      'pacientes',
      '/medico/pacientes',
      'claro',
      'Pacientes 1920',
    );
    await ctx.close();
  }
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'oscuro');
    const page = await ctx.newPage();
    vigilar(page, 'pacientes-oscuro');
    await page.goto(`${base}${conRol('/medico/pacientes')}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Pacientes' }).waitFor();
    await page.getByText('PAC-0001').first().waitFor();
    await capturar(
      page,
      'pacientes-oscuro-1440x900',
      'pacientes-oscuro',
      '/medico/pacientes',
      'oscuro',
      'Pacientes tema oscuro',
      { fullPage: true },
    );
    await axeEn(page, 'pacientes-oscuro');
    await ctx.close();
  }
  // 2. Resultados institucionales.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'resultados');
    await page.goto(`${base}${conRol('/medico/resultados')}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Resultados', exact: true }).waitFor();
    await page.getByRole('table', { name: 'Resultados guardados' }).waitFor();
    const cabeceras = await page
      .getByRole('table', { name: 'Resultados guardados' })
      .getByRole('columnheader')
      .allTextContents();
    verificar(
      'C17',
      'Resultados atribuye la clasificación a IA',
      (await page.getByText(/IA: (maligno|benigno|sin nódulos detectados)/).count()) > 0,
      `Cabeceras: ${cabeceras.join(' | ')}`,
    );
    verificar(
      'C18',
      'Vista rápida sin columna duplicada de puntuación',
      !cabeceras.some((c) => /Puntuación/i.test(c)),
      `Cabeceras: ${cabeceras.join(' | ')}`,
    );
    verificar(
      'C12',
      'Filtros de fecha explícitamente vacíos con período Todas las fechas',
      (await page.getByLabel('Período').inputValue()) === 'todas' &&
        (await page.getByLabel('Desde').count()) === 0,
      'Período=Todas las fechas; entradas personalizadas ocultas',
    );
    const selectorRevision = page.getByRole('combobox', { name: 'Revisión médica' });
    verificar(
      'C16',
      'Filtro «Revisión médica» presente con opciones semánticas',
      (await selectorRevision.count()) === 1 &&
        (await selectorRevision.locator('option').allTextContents())
          .join('|')
          .includes('Pendiente'),
      'Selector Revisión médica visible',
    );
    await capturar(
      page,
      'resultados-1440x900',
      'resultados',
      '/medico/resultados',
      'claro',
      'Resultados normal',
      { fullPage: true, html: true },
    );
    await axeEn(page, 'resultados');
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(150);
    await capturar(
      page,
      'resultados-1366x768',
      'resultados',
      '/medico/resultados',
      'claro',
      'Resultados 1366',
    );
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(150);
    await capturar(
      page,
      'resultados-1920x1080',
      'resultados',
      '/medico/resultados',
      'claro',
      'Resultados 1920',
    );
    await ctx.close();
  }
  // 3. Entrada y selector de casos.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'selector');
    await page.goto(`${base}${conRol('/medico/inferencia')}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
    await page.getByRole('heading', { name: 'Selecciona un paciente' }).waitFor();
    verificar(
      'C07',
      'Selector de paciente muestra acción contextual clara',
      (await page.getByRole('button', { name: /Crear caso\s+para PAC-0003/ }).count()) === 1 &&
        (await page.getByRole('button', { name: /Abrir análisis\s+de PAC-0001/ }).count()) === 1,
      'Paciente con casos abre análisis; paciente sin casos ofrece Crear caso',
    );
    await capturar(
      page,
      'selector-1440x900',
      'selector',
      '/medico/inferencia',
      'claro',
      'Selector de paciente',
      { fullPage: true, html: true },
    );
    await axeEn(page, 'selector');
    await ctx.close();
  }
  {
    for (const [ancho, alto] of [
      [1440, 900],
      [1366, 768],
      [1920, 1080],
    ] as const) {
      const ctx = await nuevoContexto(navegador, ancho, alto, 'claro');
      const page = await ctx.newPage();
      vigilar(page, `selector-casos-${ancho}`);
      await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia')}`, {
        waitUntil: 'domcontentloaded',
      });
      await page.getByRole('heading', { name: 'Selecciona el caso clínico' }).waitFor();
      if (ancho === 1440) {
        const botonAbrir = page.getByRole('button', { name: 'Abrir caso seleccionado' });
        verificar(
          'C25',
          'Varios casos exigen selección explícita',
          await botonAbrir.isDisabled(),
          'Abrir caso seleccionado inicia deshabilitado',
        );
        await axeEn(page, 'selector-casos');
      }
      await capturar(
        page,
        `selector-casos-${ancho}x${alto}`,
        `selector-casos-${ancho}`,
        '/medico/pacientes/pac-001/inferencia',
        'claro',
        'Selector de caso clínico',
        { fullPage: true },
      );
      await ctx.close();
    }
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'deep-link');
    await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=ajeno')}`, {
      waitUntil: 'domcontentloaded',
    });
    const alerta = page.getByRole('alert');
    await alerta.waitFor();
    verificar(
      'C24',
      'Caso explícito inválido no usa otro caso',
      /no pertenece a este paciente/i.test(await alerta.innerText()),
      'Alerta y selector visible',
    );
    await capturar(
      page,
      'deep-link-invalido-1440x900',
      'deep-link',
      '/medico/pacientes/pac-001/inferencia?caso=ajeno',
      'claro',
      'Deep link de caso inválido',
      { fullPage: true },
    );
    await ctx.close();
  }
  // 4. Workspace clínico: varias imágenes sin selección, resultado, representaciones.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'workspace');
    await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=demo')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
    await page.getByText(/Paciente PAC-0001 · Caso CASO-0001/).waitFor();
    await page.getByRole('button', { name: 'Seleccionar ecografía 1' }).waitFor();
    verificar(
      'C40',
      'Contexto clínico persistente y selector de casos solo con varios casos',
      (await page.getByRole('combobox', { name: 'Caso clínico' }).count()) === 1,
      'Contexto Paciente/Caso visible; selector presente porque el paciente tiene varios casos',
    );
    verificar(
      'C27',
      'Varias imágenes no se autoanalizan',
      await page.getByRole('button', { name: 'Analizar ecografía' }).isDisabled(),
      'Analizar ecografía deshabilitado sin selección',
    );
    verificar(
      'C56',
      'Miniaturas navegables con tres imágenes',
      (await page.getByRole('button', { name: /^Seleccionar ecografía [123]$/ }).count()) === 3,
      'Tres miniaturas accesibles',
    );
    await capturar(
      page,
      'workspace-sin-seleccion-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Workspace con varias imágenes sin selección',
      { fullPage: true, html: true },
    );
    await page.getByRole('button', { name: 'Seleccionar ecografía 1' }).click();
    await page.getByText('Clasificación del modelo: benigno').waitFor();
    await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    verificar(
      'C41',
      'Una sola acción de ampliación en el resultado',
      (await page.getByRole('button', { name: 'Ampliar visor' }).count()) === 1 &&
        (await page.getByRole('button', { name: 'Abrir visor' }).count()) === 0,
      'Solo Ampliar visor; sin segundo acceso antiguo',
    );
    verificar(
      'C28',
      'Resultado pertenece a la imagen seleccionada',
      (
        await page
          .getByRole('link', { name: 'Ver informe e historial del caso' })
          .getAttribute('href')
      )?.includes('inferencia=inf-1') === true,
      'Enlace apunta a inf-1 de img-1',
    );
    verificar(
      'C42',
      'Selector indica representación activa',
      (await page.getByLabel('Vista de la ecografía').inputValue()) === 'original',
      'Vista inicial original',
    );
    verificar(
      'C53',
      'Puntuaciones y detector tienen etiquetas semánticas distintas',
      (await page.getByText(/Puntuación de la clase global/).count()) > 0 &&
        (await page.getByText('Puntuación de detección').count()) === 0,
      'Global visible; detección en disclosure técnico',
    );
    await capturar(
      page,
      'workspace-original-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Workspace resultado original',
      { fullPage: true, html: true },
    );
    await axeEn(page, 'workspace-original');
    for (const [ancho, alto] of [
      [1366, 768],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width: ancho, height: alto });
      await page.waitForTimeout(150);
      await capturar(
        page,
        `workspace-original-${ancho}x${alto}`,
        'workspace',
        '/medico/pacientes/pac-001/inferencia?caso=demo',
        'claro',
        'Workspace original responsive',
      );
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(150);

    // Nuevo análisis: confirmación conserva historial, sin envío.
    await page.getByRole('button', { name: 'Nuevo análisis' }).click();
    const dialogoNuevo = page.getByRole('dialog', { name: 'Iniciar nuevo análisis' });
    await dialogoNuevo.waitFor();
    verificar(
      'C55',
      'Nuevo análisis exige confirmación contextual',
      /resultados y las conclusiones anteriores se conservarán/.test(
        await dialogoNuevo.innerText(),
      ),
      'Diálogo muestra conservación del historial',
    );
    await capturar(
      page,
      'nuevo-analisis-dialogo-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Confirmación Nuevo análisis',
    );
    await dialogoNuevo.getByRole('button', { name: 'Cancelar' }).click();
    await dialogoNuevo.waitFor({ state: 'hidden' });

    // Cinco representaciones.
    const selector = page.getByLabel('Vista de la ecografía');
    await selector.selectOption('hallazgos');
    const cajas = page.getByLabel('Mostrar cajas de detección');
    await cajas.waitFor();
    verificar(
      'C43',
      'Toggle de cajas solo visible en Hallazgos',
      (await page.getByRole('checkbox', { name: 'Mostrar cajas de detección' }).count()) === 1,
      'Checkbox visible en hallazgos; ausente en original',
    );
    verificar(
      'C48',
      'Caja y selector comparten índice',
      (await page.getByRole('button', { name: 'Nódulo 1' }).count()) === 1,
      'Caja SVG Nódulo 1 presente',
    );
    await capturar(
      page,
      'workspace-hallazgos-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Representación Hallazgos de IA',
      { fullPage: true },
    );
    await page.getByRole('checkbox', { name: 'Mostrar cajas de detección' }).click();
    verificar(
      'C43',
      'Cajas ocultas mantienen modo Hallazgos con texto',
      (await page.getByText('Cajas de detección ocultas.').count()) === 1,
      'Estado textual visible',
    );
    await page.getByRole('checkbox', { name: 'Mostrar cajas de detección' }).click();
    await selector.selectOption('superposicion');
    await page
      .getByText('Imagen generada por el modelo; las marcas forman parte del archivo.')
      .waitFor();
    verificar(
      'C42',
      'Superposición no ofrece toggle de anotaciones',
      (await page.getByLabel('Mostrar cajas de detección').count()) === 0,
      'Sin checkbox en superposición',
    );
    await selector.selectOption('mascara');
    await page.getByRole('img', { name: /Recurso máscara de segmentación/ }).waitFor();
    verificar(
      'C44',
      'Máscara sintética cargada sin alterar original',
      (
        await page.getByRole('img', { name: /Recurso máscara de segmentación/ }).getAttribute('src')
      )?.includes('mascara-1.svg') === true,
      'Artefacto sintético de máscara visible',
    );
    await capturar(
      page,
      'workspace-mascara-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Representación Máscara de segmentación',
      { fullPage: true },
    );
    await selector.selectOption('mgac');
    await page.getByRole('img', { name: /Recurso contorno de segmentación/ }).waitFor();
    // Ampliación: zoom, reset, Escape y foco.
    await esperarHabilitado(page, 'Ampliar visor');
    await page.getByRole('button', { name: 'Ampliar visor' }).click();
    const dialogoAmpliado = page.getByRole('dialog');
    await dialogoAmpliado.waitFor();
    await dialogoAmpliado.getByText('100 %').waitFor();
    await dialogoAmpliado.getByRole('button', { name: 'Acercar imagen' }).click();
    verificar(
      'C49',
      'Zoom de ampliación actualiza porcentaje',
      (await dialogoAmpliado.getByText('125 %').count()) === 1,
      '100% → 125%',
    );
    await capturar(
      page,
      'visor-ampliado-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Visor ampliado con zoom',
      { fullPage: false },
    );
    await dialogoAmpliado.getByRole('button', { name: 'Restablecer zoom' }).click();
    await dialogoAmpliado.getByText('100 %').waitFor();
    await page.keyboard.press('Escape');
    await dialogoAmpliado.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () => document.activeElement?.textContent?.includes('Ampliar visor') === true,
    );
    verificar(
      'C50',
      'Ampliación conserva selección y devuelve foco al cerrar',
      true,
      'Escape cierra y el foco vuelve a Ampliar visor',
    );

    // Navegación entre miniaturas: imagen 3 sin resultado no hereda el de imagen 1.
    await page.getByRole('button', { name: 'Seleccionar ecografía 3' }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes('Clasificación del modelo: benigno'),
    );
    verificar(
      'C28',
      'Cambiar a imagen sin resultado no conserva el resultado anterior',
      (await page.getByText('Clasificación del modelo: benigno').count()) === 0,
      'Sin panel de resultado para la imagen 3; el resultado de imagen 1 no persiste',
    );
    await capturar(
      page,
      'workspace-imagen3-sin-resultado-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Imagen 3 sin resultado propio',
      { fullPage: true },
    );
    await page.getByRole('button', { name: 'Seleccionar ecografía 1' }).click();
    await page.getByText('Clasificación del modelo: benigno').waitFor();
    // Pacientes / resultados en oscuro y conclusión.
    await page.getByRole('button', { name: 'Seleccionar ecografía 2' }).click();
    await page.getByRole('button', { name: 'Registrar conclusión' }).waitFor();
    const opcionesFaltantes = await page
      .getByLabel('Vista de la ecografía')
      .locator('option')
      .evaluateAll((opciones) =>
        opciones
          .filter((opcion) => (opcion as HTMLOptionElement).disabled)
          .map((opcion) => opcion.getAttribute('value')),
      );
    verificar(
      'C45',
      'Artefacto faltante no se ofrece como disponible',
      opcionesFaltantes.includes('mascara') &&
        opcionesFaltantes.includes('mgac') &&
        opcionesFaltantes.includes('superposicion'),
      `Opciones deshabilitadas: ${opcionesFaltantes.join(', ')}`,
    );
    await capturar(
      page,
      'artefacto-faltante-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Inferencia sin artefactos disponibles',
    );
    await page.getByRole('button', { name: 'Registrar conclusión' }).click();
    const dialogoConclusion = page.getByRole('dialog', { name: 'Conclusión del médico' });
    await dialogoConclusion.waitFor();
    verificar(
      'C36',
      'Conclusión no precarga la clase de la IA',
      (await page.getByLabel(/^Categoría/).inputValue()) === '',
      'Categoría inicia vacía',
    );
    verificar(
      'C54',
      'Conclusión es un panel/diálogo independiente',
      (await dialogoConclusion.getByText('inf-2', { exact: true }).count()) >= 1 &&
        (await dialogoConclusion.getByText('demo', { exact: true }).count()) >= 1 &&
        (await dialogoConclusion.getByText('img-2', { exact: true }).count()) >= 1,
      'Diálogo independiente con identificación exacta de caso, inferencia e imagen',
    );
    await capturar(
      page,
      'conclusion-abierta-1440x900',
      'workspace',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Conclusión médica abierta',
      { fullPage: false, html: true },
    );
    await axeEn(page, 'conclusion');
    await page.keyboard.press('Escape');
    await dialogoConclusion.waitFor({ state: 'hidden' });
    await ctx.close();
  }
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'caso-unico');
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-multiples/inferencia?caso=caso-multiples')}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByText(/Paciente PAC_MULTIPLES · Caso CASO-MULTIPLES/).waitFor();
    verificar(
      'C40',
      'Caso único no usa selector redundante',
      (await page.getByRole('combobox', { name: 'Caso clínico' }).count()) === 0,
      'Contexto Paciente/Caso visible sin dropdown cuando el paciente tiene un solo caso',
    );
    await capturar(
      page,
      'workspace-caso-unico-1440x900',
      'caso-unico',
      '/medico/pacientes/pac-multiples/inferencia?caso=caso-multiples',
      'claro',
      'Workspace con caso único y dos ejecuciones de la misma imagen',
      { fullPage: true },
    );
    await ctx.close();
  }
  // 5. Escenarios de nódulos, geometría y artefactos ausentes.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'nodos');
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=caso-tres-nodulos')}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByText('Clasificación del modelo: maligno').waitFor();
    verificar(
      'C56',
      'Una sola imagen no muestra miniaturas redundantes',
      (await page.getByRole('button', { name: /Seleccionar ecografía/ }).count()) === 0,
      'Sin tira de miniaturas en caso de una imagen',
    );
    const selector = page.getByLabel('Vista de la ecografía');
    await selector.selectOption('mascara');
    await page.getByRole('img', { name: /Recurso máscara de segmentación/ }).waitFor();
    const noduloSelect = page.getByLabel('Nódulo', { exact: true });
    verificar(
      'C46',
      'Selector de nódulo muestra tres opciones',
      (await noduloSelect.locator('option').count()) === 3,
      'Nódulo 1/2/3',
    );
    await noduloSelect.selectOption('2');
    await page
      .getByText(
        'Esta representación no está disponible para el nódulo seleccionado. Se muestra la imagen original.',
      )
      .waitFor();
    verificar(
      'C46',
      'Cambio de nódulo sin artefacto vuelve a original con aviso',
      (await selector.inputValue()) === 'original',
      'Fallback explícito a Original',
    );
    await capturar(
      page,
      'fallback-nodulo-1440x900',
      'nodos',
      '/medico/pacientes/pac-001/inferencia?caso=caso-tres-nodulos',
      'claro',
      'Fallback de nódulo sin artefacto',
    );
    await selector.selectOption('hallazgos');
    await page.getByRole('button', { name: 'Nódulo 3' }).click();
    verificar(
      'C48',
      'Click en caja selecciona el mismo índice del inspector',
      (await noduloSelect.inputValue()) === '3',
      'Caja Nódulo 3 actualiza selector',
    );
    await axeEn(page, 'nodos');
    await capturar(
      page,
      'tres-nodulos-hallazgos-1440x900',
      'nodos',
      '/medico/pacientes/pac-001/inferencia?caso=caso-tres-nodulos',
      'claro',
      'Tres nódulos con cajas',
      { fullPage: true },
    );
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=caso-geometria')}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    const opcionHallazgos = page
      .getByLabel('Vista de la ecografía')
      .locator('option[value="hallazgos"]');
    verificar(
      'C47',
      'Geometría inválida no ofrece hallazgos',
      await opcionHallazgos.isDisabled(),
      'Opción Hallazgos deshabilitada sin dimensiones válidas',
    );
    await capturar(
      page,
      'geometria-invalida-1440x900',
      'geometria',
      '/medico/pacientes/pac-001/inferencia?caso=caso-geometria',
      'claro',
      'Geometría incompatible sin cajas',
    );
    await ctx.close();
  }
  // 5b. Sin nódulos, sin ecografías, vacío/error y permisos.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'sin-nodulos');
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=caso-sin-nodulo')}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByText('Sin nódulos detectados').first().waitFor();
    const texto = await page.locator('body').innerText();
    verificar(
      'C51',
      'Sin nódulos no implica ausencia de enfermedad ni score falso',
      /sin nódulos detectados/i.test(texto) &&
        /no es un diagnóstico/i.test(texto) &&
        !/0\s*%/.test(texto),
      'Copy sin nódulos + aclaración; sin 0% de malignidad',
    );
    await capturar(
      page,
      'sin-nodulos-1440x900',
      'sin-nodulos',
      '/medico/pacientes/pac-001/inferencia?caso=caso-sin-nodulo',
      'claro',
      'Resultado sin nódulos detectados',
      { fullPage: true, html: true },
    );
    await axeEn(page, 'sin-nodulos');
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-sin-eco/inferencia?caso=caso-sin-eco')}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByText('Este caso todavía no tiene ecografías').waitFor();
    verificar(
      'C57',
      'Caso sin ecografías ofrece subir y no analizar',
      (await page.getByRole('button', { name: 'Subir ecografía' }).count()) >= 1 &&
        /subir ecografía/i.test(await page.locator('body').innerText()),
      'Estado vacío con acción Subir ecografía',
    );
    await capturar(
      page,
      'workspace-sin-ecografias-1440x900',
      'vacio',
      '/medico/pacientes/pac-sin-eco/inferencia?caso=caso-sin-eco',
      'claro',
      'Caso sin ecografías',
      { fullPage: true },
    );
    await page.goto(`${base}${conRol('/medico/pacientes?escenario=vacio')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByText('Todavía no hay pacientes').waitFor();
    await capturar(
      page,
      'pacientes-vacio-1440x900',
      'vacio',
      '/medico/pacientes?escenario=vacio',
      'claro',
      'Listado de pacientes vacío',
      { fullPage: true },
    );
    await page.goto(`${base}${conRol('/medico/pacientes?escenario=error')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('alert').waitFor();
    verificar(
      'C57',
      'Error inicial distinto de vacío',
      (await page.getByText('Todavía no hay pacientes').count()) === 0 &&
        (await page.getByRole('alert').count()) >= 1,
      'Alerta de error sin mensaje de vacío',
    );
    await capturar(
      page,
      'pacientes-error-1440x900',
      'error',
      '/medico/pacientes?escenario=error',
      'claro',
      'Error inicial de carga de pacientes',
      { fullPage: true },
    );
    await axeEn(page, 'error');
    await ctx.close();
  }
  // 5c. Acceso sin permiso y sesión expirada.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'permisos');
    await page.goto(`${base}${conRol('/medico/pacientes?escenario=sinPermiso')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('alert').first().waitFor();
    await page.waitForTimeout(200);
    const cuerpoSinPermiso = await page.locator('body').innerText();
    const respuesta403 = solicitudes.some(
      (item) => item.escenario === 'permisos' && item.estado === 403,
    );
    verificar(
      'C61',
      'Sin permiso bloquea el acceso',
      respuesta403 &&
        !cuerpoSinPermiso.includes('PAC-0001') &&
        (await page.getByRole('alert').count()) >= 1,
      `HTTP 403 interceptado=${respuesta403}; sin filas clínicas; alerta visible`,
    );
    await page.goto(
      `${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=demo&escenario=sesionExpirada')}`,
      {
        waitUntil: 'domcontentloaded',
      },
    );
    const alertaSesion = page.getByRole('alert').first();
    await alertaSesion.waitFor();
    await page.waitForTimeout(200);
    const cuerpoSesion = await page.locator('body').innerText();
    const respuesta401 = solicitudes.some(
      (item) => item.escenario === 'permisos' && item.estado === 401,
    );
    verificar(
      'C61',
      'Sesión expirada bloquea acceso y explica el motivo',
      respuesta401 &&
        /sesión ha expirado|sesión expiró/i.test(cuerpoSesion) &&
        !cuerpoSesion.includes('PAC-0001'),
      `HTTP 401 interceptado=${respuesta401}; alerta=${(await alertaSesion.innerText()).slice(0, 80)}`,
    );
    await capturar(
      page,
      'sesion-expirada-1440x900',
      'permisos',
      '/medico/pacientes/pac-001/inferencia?caso=demo&escenario=sesionExpirada',
      'claro',
      'Sesión expirada en workspace',
      { fullPage: true },
    );
    await ctx.close();
  }
  // 6. Tema oscuro: workspace original/hallazgos/máscara/conclusión y error.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'oscuro');
    const page = await ctx.newPage();
    vigilar(page, 'oscuro');
    await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=demo')}`, {
      waitUntil: 'domcontentloaded',
    });
    const thumb = page.getByRole('button', { name: 'Seleccionar ecografía 1' });
    await thumb.waitFor();
    await thumb.click();
    await page.getByText('Clasificación del modelo: benigno').waitFor();
    await capturar(
      page,
      'workspace-original-oscuro-1440x900',
      'oscuro',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'oscuro',
      'Workspace original tema oscuro',
      { fullPage: true },
    );
    const selector = page.getByLabel('Vista de la ecografía');
    await selector.selectOption('hallazgos');
    await capturar(
      page,
      'workspace-hallazgos-oscuro-1440x900',
      'oscuro',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'oscuro',
      'Hallazgos tema oscuro',
    );
    await selector.selectOption('mascara');
    await page.getByRole('img', { name: /Recurso máscara de segmentación/ }).waitFor();
    await capturar(
      page,
      'workspace-mascara-oscuro-1440x900',
      'oscuro',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'oscuro',
      'Máscara tema oscuro',
    );
    await page.getByRole('button', { name: 'Seleccionar ecografía 2' }).click();
    await esperarHabilitado(page, 'Registrar conclusión');
    await page.getByRole('button', { name: 'Registrar conclusión' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Conclusión del médico' });
    await dialogo.waitFor();
    await capturar(
      page,
      'conclusion-abierta-oscuro-1440x900',
      'oscuro',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'oscuro',
      'Conclusión tema oscuro',
    );
    await page.keyboard.press('Escape');
    await page.goto(`${base}${conRol('/medico/pacientes?escenario=error')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('alert').waitFor();
    await capturar(
      page,
      'error-oscuro-1440x900',
      'oscuro',
      '/medico/pacientes?escenario=error',
      'oscuro',
      'Error de carga tema oscuro',
    );
    await ctx.close();
  }
  // 7. Zoom 200% equivalente y reflow 320.
  {
    const ctx = await nuevoContexto(navegador, 720, 450, 'claro', 2);
    const page = await ctx.newPage();
    vigilar(page, 'zoom200');
    await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=demo')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('button', { name: 'Seleccionar ecografía 1' }).click();
    await page.getByText('Clasificación del modelo: benigno').waitFor();
    await capturar(
      page,
      'zoom200-equivalente-720x450-dpr2',
      'zoom200',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Zoom 200% equivalente: viewport 720x450 CSS px, DPR 2',
      { fullPage: true },
    );
    const medida = await medir(page);
    verificar(
      'C63',
      'Zoom equivalente no produce desborde global',
      medida.anchoDocumento <= medida.anchoVentana,
      `Documento ${medida.anchoDocumento} px; ventana ${medida.anchoVentana} px`,
    );
    await ctx.close();
  }
  {
    const ctx = await nuevoContexto(navegador, 320, 800, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'reflow');
    await page.goto(`${base}${conRol('/medico/pacientes/pac-001/inferencia?caso=demo')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('button', { name: 'Seleccionar ecografía 1' }).click();
    await page.getByText('Clasificación del modelo: benigno').waitFor();
    await capturar(
      page,
      'reflow-320x800',
      'reflow',
      '/medico/pacientes/pac-001/inferencia?caso=demo',
      'claro',
      'Reflow a 320 CSS px',
      { fullPage: true },
    );
    const medida = await medir(page);
    verificar(
      'C63',
      'Reflow 320 px sin desborde global en contenido no tabular',
      medida.anchoDocumento <= medida.anchoVentana + 1,
      `Documento ${medida.anchoDocumento} px; ventana ${medida.anchoVentana} px`,
    );
    await ctx.close();
  }
  // 8. Contraste y teclado sobre la acción primaria de pacientes.
  {
    const ctx = await nuevoContexto(navegador, 1440, 900, 'claro');
    const page = await ctx.newPage();
    vigilar(page, 'contraste');
    await page.goto(`${base}${conRol('/medico/pacientes')}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.getByRole('heading', { name: 'Pacientes' }).waitFor();
    await page.getByText('PAC-0001').first().waitFor();
    const contraste = await page.evaluate(() => {
      const normalizar = (color: string): [number, number, number] | null => {
        const c = document.createElement('canvas').getContext('2d');
        if (!c) return null;
        c.fillStyle = '#010203';
        c.fillStyle = color;
        const s = c.fillStyle;
        if (s.startsWith('#')) {
          return [
            parseInt(s.slice(1, 3), 16),
            parseInt(s.slice(3, 5), 16),
            parseInt(s.slice(5, 7), 16),
          ];
        }
        const m = s.match(/rgba?\(([^)]+)\)/);
        if (m) {
          const p = m[1]!.split(',').map((v) => Number(v.trim()));
          return p.length >= 3 ? [p[0]!, p[1]!, p[2]!] : null;
        }
        const oklch = color.match(
          /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*[\d.]+%?)?\s*\)/i,
        );
        if (oklch) {
          const L = oklch[2] === '%' ? Number(oklch[1]) / 100 : Number(oklch[1]);
          const C = Number(oklch[3]);
          const H = (Number(oklch[4]) * Math.PI) / 180;
          const a = C * Math.cos(H);
          const b = C * Math.sin(H);
          const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
          const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
          const s_ = L - 0.0894841775 * a - 1.291485548 * b;
          const l = l_ ** 3;
          const m2 = m_ ** 3;
          const s2 = s_ ** 3;
          const r = 4.0767416621 * l - 3.3077115913 * m2 + 0.2309699292 * s2;
          const g = -1.2684380046 * l + 2.6097574011 * m2 - 0.3413193965 * s2;
          const bl = -0.0041960863 * l - 0.7034186147 * m2 + 1.707614701 * s2;
          const gamma = (v: number) => {
            const x = Math.max(0, Math.min(1, v));
            return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
          };
          return [
            Math.round(gamma(r) * 255),
            Math.round(gamma(g) * 255),
            Math.round(gamma(bl) * 255),
          ];
        }
        return null;
      };
      const fondo = (el: Element): string => {
        let actual: Element | null = el;
        while (actual) {
          const color = getComputedStyle(actual).backgroundColor;
          if (color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
          actual = actual.parentElement;
        }
        return 'rgb(255, 255, 255)';
      };
      const luminancia = ([r, g, b]: [number, number, number]): number => {
        const lineal = [r, g, b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * lineal[0]! + 0.7152 * lineal[1]! + 0.0722 * lineal[2]!;
      };
      const ratio = (el: Element | null): number | null => {
        if (!el) return null;
        const estilo = getComputedStyle(el);
        const a = normalizar(estilo.color);
        const b = normalizar(fondo(el));
        if (!a || !b) return null;
        const l1 = luminancia(a);
        const l2 = luminancia(b);
        return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
      };
      return {
        texto_principal: ratio(document.querySelector('h1')),
        texto_secundario: ratio(
          document.querySelector('p.text-muted-foreground, .text-muted-foreground'),
        ),
        boton_primario: ratio(
          Array.from(document.querySelectorAll('button')).find(
            (boton) =>
              /Nuevo paciente|Registrar paciente/.test(boton.textContent ?? '') ||
              /bg-primary/.test(boton.className),
          ) ?? document.querySelector('button'),
        ),
        etiqueta_badge: ratio(document.querySelector('.rounded-full')),
        muestra: {
          h1: getComputedStyle(document.querySelector('h1') ?? document.body).color,
          fondo: fondo(document.querySelector('h1') ?? document.body),
        },
      };
    });
    writeFileSync(join(salida, 'qa/contraste-manual.json'), JSON.stringify(contraste, null, 2));
    const ratios = [
      contraste.texto_principal,
      contraste.texto_secundario,
      contraste.boton_primario,
    ].filter((v): v is number => typeof v === 'number');
    verificar(
      'C64',
      'Contraste medido en texto y acción principal',
      ratios.length === 3 && ratios.every((r) => r >= 4.5),
      `Ratios: ${JSON.stringify(contraste)}`,
    );
    let foco = {
      tag: '',
      texto: '',
      visible: false,
      outline: 'none',
      ancho: '',
      sombra: 'none',
      iteraciones: 0,
    };
    for (let intento = 0; intento < 6; intento += 1) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(60);
      foco = await page.evaluate((iteraciones) => {
        const activo = document.activeElement;
        const estilo = activo ? getComputedStyle(activo) : null;
        return {
          tag: activo?.tagName ?? '',
          texto: (activo?.textContent ?? '').trim().slice(0, 40),
          visible: Boolean(activo && activo !== document.body),
          outline: estilo?.outlineStyle ?? '',
          ancho: estilo?.outlineWidth ?? '',
          sombra: estilo?.boxShadow ?? '',
          iteraciones,
        };
      }, intento + 1);
      if (foco.visible && (foco.outline !== 'none' || foco.sombra !== 'none')) break;
    }
    writeFileSync(join(salida, 'qa/teclado-foco.json'), JSON.stringify(foco, null, 2));
    verificar(
      'C63',
      'Foco visible al navegar con teclado',
      foco.visible && (foco.outline !== 'none' || foco.sombra !== 'none'),
      `activo=${foco.tag} «${foco.texto}» outline=${foco.outline} ${foco.ancho} sombra=${foco.sombra}`,
    );
    const interactivos = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button, a, select, input'))
        .slice(0, 80)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            tag: el.tagName,
            texto: (el.textContent ?? '').trim().slice(0, 40),
            ancho: Math.round(r.width),
            alto: Math.round(r.height),
          };
        }),
    );
    writeFileSync(join(salida, 'qa/medidas-controles.json'), JSON.stringify(interactivos, null, 2));
    await ctx.close();
  }
  const escritorio = capturas.filter(
    (captura) =>
      /^(1366|1440|1920)x/.test(captura.viewport) &&
      !captura.archivo.includes('zoom') &&
      !captura.archivo.includes('reflow'),
  );
  const desbordes = escritorio.filter(
    (captura) => captura.anchoDocumento > captura.anchoVentana + 1,
  );
  verificar(
    'C62',
    'Escritorio 1366/1440/1920 claro y oscuro sin desbordes horizontales',
    escritorio.length >= 8 && desbordes.length === 0,
    `${escritorio.length} capturas de escritorio; desbordes: ${desbordes.map((c) => c.archivo).join(', ') || 'ninguno'}`,
  );
}

async function main(): Promise<void> {
  const navegador = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    await capturarAntes(navegador);
    await flujoDespues(navegador);
  } finally {
    await navegador.close();
  }
  const erroresInesperados = consola.filter((item) => !item.esperado);
  const hashImagenSintetica = createHash('sha256')
    .update(readFileSync(join(process.cwd(), 'public/demo/ecografia-1.svg')))
    .digest('hex');
  const manifest = {
    fecha: RELOJ,
    zona: ZONA,
    locale: 'es-EC',
    commit,
    base,
    baseAntes: baseAntes || null,
    contexto: CONTEXTO_SINTETICO,
    hashImagenSinteticaOriginal: hashImagenSintetica,
    hashImagenSinteticaOriginalNota:
      'SHA-256 de public/demo/ecografia-1.svg; patrón geométrico sintético. Ningún artefacto original se modifica al cambiar de vista.',
    capturas,
    antes: antesCapturas,
    verificaciones,
    axe,
    erroresInesperados,
    fallosRed,
    solicitudes,
    mediciones,
  };
  writeFileSync(join(salida, 'after/visual-manifest.json'), JSON.stringify(manifest, null, 2));
  writeFileSync(
    join(salida, 'before/manifest.json'),
    JSON.stringify({ commit, base: baseAntes, capturas: antesCapturas }, null, 2),
  );
  writeFileSync(join(salida, 'qa/axe-summary.json'), JSON.stringify(axe, null, 2));
  writeFileSync(join(salida, 'after/consola.json'), JSON.stringify(consola, null, 2));
  const fallos = verificaciones.filter((item) => !item.ok);
  const axeFallos = axe.filter((item) => !item.ok);
  const red = fallosRed.filter((item) => item.error !== 'net::ERR_ABORTED');
  console.log(
    `Resumen P02: ${verificaciones.length - fallos.length}/${verificaciones.length} verificaciones; ${capturas.length} capturas después; ${antesCapturas.length} antes; axe fallos=${axeFallos.length}; errores=${erroresInesperados.length}; red=${red.length}`,
  );
  if (fallos.length || axeFallos.length || erroresInesperados.length || red.length)
    process.exitCode = 1;
}

await main();
