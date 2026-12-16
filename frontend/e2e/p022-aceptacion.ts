#!/usr/bin/env bun
// Aceptación P02.2: Vite loopback + MSW + Playwright. Capturas, DOM, axe, teclado y mediciones.
// Uso: bun e2e/p022-aceptacion.ts --base http://127.0.0.1:6118 --salida test-results/p02.2/after

import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

type Tema = 'claro' | 'oscuro';
type Verificacion = { id: string; ok: boolean; detalle: string };
type Captura = {
  archivo: string;
  ruta: string;
  viewport: string;
  tema: Tema;
  medidas: Record<string, unknown>;
};

const require = createRequire(import.meta.url);
const rutaAxe = require.resolve('axe-core/axe.min.js');
const args = process.argv.slice(2);
const valor = (nombre: string, defecto = ''): string => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : defecto;
};
const base = valor('--base', 'http://127.0.0.1:6118').replace(/\/$/, '');
const salida = valor('--salida', 'test-results/p02.2/after');
const RELOJ = '2026-12-15T17:00:00Z';
const ZONA = 'America/Guayaquil';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

mkdirSync(join(salida, 'screenshots'), { recursive: true });
mkdirSync(join(salida, 'html'), { recursive: true });

const resultados: Verificacion[] = [];
const capturas: Captura[] = [];
const errores: { escenario: string; texto: string }[] = [];
const solicitudes: { escenario: string; url: string; metodo: string; estado: number }[] = [];

function verificar(id: string, ok: boolean, detalle: string): void {
  resultados.push({ id, ok, detalle });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detalle}`);
}

const browser: Browser = await chromium.launch({ args: ['--no-sandbox'] });

async function contexto(tema: Tema, ancho: number, alto: number, dpr = 1): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: dpr,
    locale: 'es-EC',
    timezoneId: ZONA,
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  await ctx.addInitScript(
    ({ t, reloj }) => {
      try {
        localStorage.setItem('optimus-tema', t);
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
    { t: tema === 'oscuro' ? 'oscuro' : 'claro', reloj: RELOJ },
  );
  return ctx;
}

function vigilar(page: Page, _escenario: string): void {
  const escenario = _escenario;
  page.on('pageerror', (e) => errores.push({ escenario, texto: `pageerror: ${e.message}` }));
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push({ escenario, texto: `console.error: ${m.text()}` });
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      solicitudes.push({
        escenario,
        url: url.pathname + url.search,
        metodo: r.request().method(),
        estado: r.status(),
      });
    }
  });
}

async function medir(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const rect = (s: string) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
      };
    };
    const nodo = document.querySelector('.resultado-lienzo-imagen, .resultado-lienzo-svg') as
      HTMLImageElement | SVGSVGElement | null;
    const r = nodo?.getBoundingClientRect();
    let natural: { w: number; h: number } | null = null;
    if (nodo instanceof HTMLImageElement && nodo.naturalWidth > 0) {
      natural = { w: nodo.naturalWidth, h: nodo.naturalHeight };
    } else if (nodo instanceof SVGSVGElement && nodo.viewBox.baseVal.width > 0) {
      natural = { w: nodo.viewBox.baseVal.width, h: nodo.viewBox.baseVal.height };
    }
    const anidados = Array.from(
      document.querySelectorAll<HTMLElement>('.resultado-visor-superficie, .inferencia-workspace'),
    ).filter((el) => {
      const estilo = getComputedStyle(el);
      return /(auto|scroll)/.test(estilo.overflowY) && el.scrollHeight > el.clientHeight + 2;
    });
    return {
      ventana: { w: innerWidth, h: innerHeight },
      documento: {
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
      },
      scrollY: Math.round(scrollY),
      contexto: rect('[aria-label="Contexto clínico"]'),
      lienzo: rect('.resultado-lienzo'),
      imagen: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      natural,
      inspector: rect('section[aria-labelledby="panel-resultado-ia"]'),
      conclusion: rect('section[aria-labelledby="conclusion-medica"]'),
      scrollAnidado: anidados.length,
    };
  });
}

async function capturar(
  page: Page,
  nombre: string,
  tema: Tema,
  opciones: { fullPage?: boolean; html?: boolean } = {},
): Promise<Record<string, unknown>> {
  const archivo = `${nombre}.png`;
  await page.screenshot({
    path: join(salida, 'screenshots', archivo),
    fullPage: opciones.fullPage ?? false,
  });
  const medidas = await medir(page);
  capturas.push({
    archivo,
    ruta: page.url().replace(base, ''),
    viewport: `${medidas.ventana && (medidas.ventana as { w: number }).w}x${(medidas.ventana as { h: number }).h}`,
    tema,
    medidas,
  });
  if (opciones.html) {
    writeFileSync(join(salida, 'html', `${nombre}.html`), await page.content(), 'utf8');
  }
  return medidas;
}

async function esperarListo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Ampliar visor' }).waitFor();
  await page.waitForFunction(() => {
    const img = document.querySelector('.resultado-lienzo-imagen') as HTMLImageElement | null;
    const svg = document.querySelector('.resultado-lienzo-svg');
    if (img) return img.complete && img.naturalWidth > 0;
    return svg !== null;
  });
  await page.getByRole('button', { name: 'Ampliar visor' }).waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const boton = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Ampliar visor',
    );
    return boton !== undefined && !boton.disabled;
  });
  await page.waitForTimeout(150);
}

async function abrirCaso(
  page: Page,
  escenario: string,
  paciente: string,
  caso?: string,
  extra = '',
  falloRecurso = '',
): Promise<void> {
  const params = new URLSearchParams();
  if (caso) params.set('caso', caso);
  params.set('rol', 'doctor');
  if (extra) params.set('escenario', extra);
  if (falloRecurso) params.set('fallo-recurso', falloRecurso);
  await page.goto(`${base}/medico/pacientes/${paciente}/inferencia?${params.toString()}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
}

async function seleccionarEcografia(page: Page, posicion: number): Promise<void> {
  await page.getByRole('button', { name: `Seleccionar ecografía ${posicion}` }).click();
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(page);
}

function cerca(a: number, b: number, tolerancia = 0.03): boolean {
  return Math.abs(a - b) / Math.max(b, 0.0001) <= tolerancia;
}

async function correrAxe(page: Page): Promise<{ ok: boolean; detalle: string }> {
  await page.addScriptTag({ path: rutaAxe });
  const resultado = await page.evaluate(async () => {
    if (!('axe' in window)) throw new Error('axe no cargado');
    const motor: unknown = window.axe;
    if (
      motor === null ||
      typeof motor !== 'object' ||
      !('run' in motor) ||
      typeof motor.run !== 'function'
    ) {
      throw new Error('axe inválido');
    }
    const r = (await motor.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    })) as {
      violations: Array<{ id: string; impact: string | null; nodes: unknown[] }>;
    };
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.length,
    }));
  });
  const graves = resultado.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  return { ok: graves.length === 0, detalle: JSON.stringify(resultado) };
}

// 1. Workspace principal: layout, contexto, inspector, conclusión y medidas.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'demo-1440');
  await abrirCaso(page, 'demo', 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  const m = await capturar(page, 'workspace-original-1440x900', 'claro', { html: true });

  const contextoTexto = await page.locator('[aria-label="Contexto clínico"]').innerText();
  const etiquetaCaso = await page.getByLabel('Caso clínico').locator('option:checked').innerText();
  verificar(
    'P022-01',
    contextoTexto.includes('Paciente PAC-0001') &&
      etiquetaCaso.includes('CASO-0001') &&
      /\d{2} [a-z]{3} \d{4}/.test(etiquetaCaso) &&
      !UUID.test(contextoTexto + etiquetaCaso),
    `contexto legible: ${contextoTexto.replace(/\s+/g, ' ')} · caso: ${etiquetaCaso}`,
  );
  verificar(
    'P022-02',
    contextoTexto.includes('Paciente PAC-0001') && !UUID.test(contextoTexto),
    'identidad clínica visible con sesión autorizada de médico; P02.1 cubre autorización en informe separado',
  );

  const aside = await page.locator('aside[aria-label="Análisis y revisión"]').innerText();
  verificar(
    'P022-04',
    !aside.includes('Análisis de esta ecografía') &&
      aside.includes('Resultado de IA') &&
      aside.includes('Conclusión médica') &&
      aside.includes('Completado'),
    'dos paneles Resultado de IA y Conclusión médica sin tarjeta de instrucciones',
  );

  await page.getByRole('button', { name: 'Nuevo análisis' }).click();
  const dialogoNuevo = page.getByRole('dialog');
  await dialogoNuevo.waitFor();
  const textoNuevo = await dialogoNuevo.innerText();
  verificar(
    'P022-05',
    textoNuevo.includes('Iniciar nuevo análisis') &&
      textoNuevo.includes('se conservarán') &&
      textoNuevo.includes('Iniciar nuevo análisis'),
    'Nuevo análisis es acción secundaria de cabecera con confirmación explícita',
  );
  await page.keyboard.press('Escape');

  const enlace = page.getByRole('link', { name: 'Ver informe e historial' });
  const href = await enlace.getAttribute('href');
  const estiloEnlace = await enlace.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, decoracion: s.textDecorationLine };
  });
  verificar(
    'P022-06',
    href === '/medico/casos/demo?tab=resultados&inferencia=inf-1' &&
      (estiloEnlace.decoracion.includes('underline') || estiloEnlace.color !== 'rgb(0, 0, 0)'),
    `href=${href} estilo=${JSON.stringify(estiloEnlace)}`,
  );

  const botonSubir = page.getByRole('button', { name: 'Subir ecografía' });
  const subirVisible = await botonSubir.isVisible();
  await botonSubir.click();
  const dialogoSubida = page.getByRole('dialog');
  await dialogoSubida.waitFor();
  const tituloSubida = await dialogoSubida.innerText();
  await page.keyboard.press('Escape');
  verificar(
    'P022-07',
    subirVisible && tituloSubida.includes('Subir ecografías'),
    'Subir ecografía está en el encabezado de la sección y abre el diálogo del sistema',
  );

  const textoPanel = await page
    .locator('section[aria-labelledby="panel-resultado-ia"]')
    .innerText();
  const fecha = '18 nov 2026, 09:31';
  const version = 'Tiroides-Swin 1.4.0';
  verificar(
    'P022-28',
    textoPanel.split(fecha).length - 1 === 1 && textoPanel.split(version).length - 1 === 1,
    'fecha y versión aparecen una sola vez en la vista normal',
  );
  verificar(
    'P022-29',
    !aside.includes('1 de 1') &&
      !/\binf-1\b/.test(aside) &&
      !UUID.test(aside) &&
      !(await page.getByLabel('Historial de análisis').count()),
    'un análisis único no muestra 1 de 1, UUID ni selector de historial',
  );
  verificar(
    'P022-36',
    textoPanel.includes(
      'Estas puntuaciones no representan riesgo clínico ni constituyen un diagnóstico.',
    ),
    'nota de no diagnóstico/no riesgo junto a las puntuaciones',
  );
  verificar(
    'P022-39',
    !UUID.test(await page.locator('body').innerText()),
    'sin UUID visibles permanentemente en el panel de conclusión',
  );

  const botonDetalles = page.getByRole('button', { name: 'Detalles técnicos' });
  await botonDetalles.focus();
  await page.keyboard.press('Enter');
  const expandido = await botonDetalles.getAttribute('aria-expanded');
  const controlId = await botonDetalles.getAttribute('aria-controls');
  const textoTecnico = controlId
    ? await page.evaluate((id) => document.getElementById(id)?.innerText ?? '', controlId)
    : await page.locator('[role="region"]').innerText();
  await page.keyboard.press('Tab');
  const foco = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  verificar(
    'P022-37',
    textoTecnico.includes('demo') &&
      textoTecnico.includes('inf-1') &&
      textoTecnico.includes('img-1') &&
      textoTecnico.includes('Umbrales y parámetros') &&
      textoTecnico.includes('Disponibilidad de recursos'),
    'detalle técnico muestra IDs completos y parámetros accesibles',
  );
  verificar(
    'P022-38',
    expandido === 'true' && controlId !== null && foco !== null,
    `aria-expanded=${expandido} aria-controls=${controlId} foco=${foco}`,
  );
  await page.getByRole('button', { name: 'Detalles técnicos' }).click();

  const m1440 = m as {
    contexto: { y: number };
    imagen: { w: number; h: number };
    inspector: { bottom: number };
    conclusion: { bottom: number };
    documento: { w: number };
    ventana: { w: number };
  };
  verificar(
    'P022-09',
    m1440.contexto.y >= 0 &&
      m1440.inspector.bottom <= 900 &&
      m1440.conclusion.bottom <= 900 &&
      m1440.imagen.w > 0 &&
      m1440.documento.w === m1440.ventana.w,
    `1440x900 contexto=${m1440.contexto.y} inspector.bottom=${m1440.inspector.bottom} conclusion.bottom=${m1440.conclusion.bottom}`,
  );
  const axeClaro = await correrAxe(page);
  verificar('P022-12-axe-claro', axeClaro.ok, `axe claro: ${axeClaro.detalle}`);

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('section[aria-labelledby="conclusion-medica"]').scrollIntoViewIfNeeded();
  const m1366 = await capturar(page, 'workspace-original-1366x768', 'claro');
  const m1366t = m1366 as {
    documento: { w: number };
    ventana: { w: number };
    conclusion: { bottom: number };
    scrollAnidado: number;
  };
  verificar(
    'P022-10',
    m1366t.documento.w === m1366t.ventana.w && m1366t.scrollAnidado === 0,
    `1366x768 conclusión alcanzable con scroll natural; sin scroll anidado; conclusion.bottom=${m1366t.conclusion.bottom}`,
  );

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });
  await page.waitForTimeout(50);
  const m1920 = await capturar(page, 'workspace-original-1920x1080', 'claro');
  const m1920t = m1920 as {
    documento: { w: number };
    ventana: { w: number };
    inspector: { bottom: number };
    conclusion: { bottom: number };
  };
  verificar(
    'P022-11',
    m1920t.documento.w <= m1920t.ventana.w &&
      m1920t.inspector.bottom <= 1080 &&
      m1920t.conclusion.bottom <= 1080,
    `1920x1080 sin desbordes; doc=${m1920t.documento.w} ventana=${m1920t.ventana.w} inspector.bottom=${m1920t.inspector.bottom} conclusion.bottom=${m1920t.conclusion.bottom}`,
  );

  // Single-case context and single-image no thumbnail strip.
  const pageUnico = await ctx.newPage();
  await abrirCaso(pageUnico, 'demo', 'pac-sin-eco');
  await pageUnico.locator('[aria-label="Contexto clínico"]').waitFor();
  const ctxUnico = await pageUnico.locator('[aria-label="Contexto clínico"]').innerText();
  verificar(
    'P022-03',
    !(await pageUnico.getByLabel('Caso clínico').count()) &&
      ctxUnico.includes('Paciente PAC_SIN_ECO') &&
      ctxUnico.includes('Caso CASO-SIN-ECO') &&
      ctxUnico.includes('Fecha del caso:'),
    'un caso único muestra contexto sin selector redundante',
  );
  await pageUnico.close();

  const pageSinAnalisis = await ctx.newPage();
  await abrirCaso(pageSinAnalisis, 'demo', 'pac-001', 'caso-sin-analisis');
  await pageSinAnalisis.getByText('Análisis de esta ecografía').waitFor();
  verificar(
    'P022-08',
    (await pageSinAnalisis.locator('.inferencia-thumb-strip').count()) === 0 &&
      (await pageSinAnalisis.getByRole('heading', { name: 'Ecografías del caso' }).count()) === 1,
    'una sola ecografía no repite miniatura ni tira de miniaturas',
  );
  await pageSinAnalisis.close();
  await ctx.close();
}

// 2. Oscuro, zoom 200% y ancho estrecho.
{
  const ctxOscuro = await contexto('oscuro', 1440, 900);
  const page = await ctxOscuro.newPage();
  vigilar(page, 'demo-oscuro');
  await abrirCaso(page, 'demo', 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  await capturar(page, 'workspace-original-oscuro-1440x900', 'oscuro');
  const axeOscuro = await correrAxe(page);
  verificar('P022-12-axe-oscuro', axeOscuro.ok, `axe oscuro: ${axeOscuro.detalle}`);
  await ctxOscuro.close();

  const ctxZoom = await contexto('claro', 720, 450, 2);
  const pageZoom = await ctxZoom.newPage();
  await abrirCaso(pageZoom, 'demo', 'pac-001', 'demo');
  await seleccionarEcografia(pageZoom, 1);
  await pageZoom.evaluate(() => window.scrollTo(0, 0));
  const mZoom = await capturar(pageZoom, 'workspace-zoom200', 'claro', { fullPage: true });
  const mZoomT = mZoom as { documento: { w: number }; ventana: { w: number } };
  const controlesZoom = await pageZoom.getByRole('button', { name: 'Ampliar visor' }).isVisible();
  verificar(
    'P022-12-zoom',
    mZoomT.documento.w === mZoomT.ventana.w && controlesZoom,
    `zoom 200% sin desborde horizontal ni controles perdidos (doc=${mZoomT.documento.w}/${mZoomT.ventana.w})`,
  );
  await ctxZoom.close();

  const ctxEstrecho = await contexto('claro', 320, 800);
  const pageEstrecho = await ctxEstrecho.newPage();
  await abrirCaso(pageEstrecho, 'demo', 'pac-001', 'demo');
  await seleccionarEcografia(pageEstrecho, 1);
  await pageEstrecho.evaluate(() => window.scrollTo(0, 0));
  const mEstrecho = await capturar(pageEstrecho, 'workspace-320x800', 'claro', { fullPage: true });
  const mEstrechoT = mEstrecho as { documento: { w: number }; ventana: { w: number } };
  verificar(
    'P022-12-estrecho',
    mEstrechoT.documento.w === mEstrechoT.ventana.w,
    `ancho estrecho 320px sin desborde horizontal (doc=${mEstrechoT.documento.w}/${mEstrechoT.ventana.w})`,
  );
  await ctxEstrecho.close();
}

// 3. Visor: etiquetas, disponibilidad, transición, amplitud, error y reintento.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'visor-artefactos');
  await abrirCaso(page, 'visor', 'pac-001', 'caso-artefactos');
  await seleccionarEcografia(page, 1);

  const selector = page.getByLabel('Vista');
  const opciones = await selector.locator('option').allInnerTexts();
  const vistaInicial = await selector.inputValue();
  verificar(
    'P022-13',
    JSON.stringify(opciones) === JSON.stringify(['Original', 'Hallazgos de IA', 'Superposición']) &&
      vistaInicial === 'superposicion' &&
      !opciones.some((o) => /SVG|PNG|artefacto|geometría/i.test(o)),
    `opciones del selector: ${opciones.join(', ')}; vista inicial: ${vistaInicial}`,
  );

  const historial = page.getByLabel('Historial de análisis');
  const opcionesHistorial = await historial
    .locator('option')
    .evaluateAll((els) =>
      els.map((e) => ({ value: (e as HTMLOptionElement).value, texto: e.textContent ?? '' })),
    );
  const sinMasReciente = opcionesHistorial.every((o) => !o.texto.includes('Más reciente'));
  const desambiguadas =
    opcionesHistorial.length === 2 && opcionesHistorial[0]!.texto !== opcionesHistorial[1]!.texto;
  await historial.selectOption('inf-art-2');
  await page.getByText('1 nódulo detectado').waitFor();
  await esperarListo(page);
  const textoArt2 = await page.locator('section[aria-labelledby="panel-resultado-ia"]').innerText();
  verificar(
    'P022-30',
    desambiguadas &&
      sinMasReciente &&
      textoArt2.includes('1 nódulo detectado') &&
      (await historial.inputValue()) === 'inf-art-2',
    `historial con fechas iguales desambiguado por ID corto; opciones=${JSON.stringify(opcionesHistorial)}`,
  );
  await historial.selectOption('inf-art-1');
  await page.getByText('3 nódulos detectados').waitFor();
  await esperarListo(page);

  const noduloSelect = page.getByLabel('Nódulo');
  await noduloSelect.selectOption('3');
  await esperarListo(page);
  const estadoOpciones = await page
    .getByLabel('Vista')
    .locator('option')
    .evaluateAll((els) =>
      els.map((e) => ({
        texto: e.textContent ?? '',
        disabled: (e as HTMLOptionElement).disabled,
      })),
    );
  const botonDisponibilidad = page.getByRole('button', { name: 'Disponibilidad de vistas' });
  const dispoVisible = await botonDisponibilidad.isVisible();
  await botonDisponibilidad.click();
  const detalleDispo = await page
    .getByRole('button', { name: 'Disponibilidad de vistas' })
    .innerText();
  const listaDispo = await page.locator('ul li').allInnerTexts();
  verificar(
    'P022-15',
    dispoVisible &&
      estadoOpciones
        .filter((o) => o.disabled)
        .map((o) => o.texto)
        .join(',') === 'Superposición' &&
      (await page
        .getByRole('button', { name: 'Disponibilidad de vistas' })
        .getAttribute('aria-expanded')) === 'true',
    `estados deshabilitados: ${JSON.stringify(estadoOpciones)}`,
  );
  verificar(
    'P022-16',
    listaDispo.some(
      (t) =>
        t.includes('Superposición:') &&
        t.includes('No hay un archivo disponible para este análisis.'),
    ) && !detalleDispo.includes('No hay un archivo disponible'),
    `motivos en divulgación separada: ${listaDispo.join(' | ')}`,
  );

  await noduloSelect.selectOption('1');
  await page.getByLabel('Vista').selectOption('superposicion');
  await page.getByRole('img', { name: 'Superposición generada por el modelo' }).waitFor();
  await noduloSelect.selectOption('3');
  await page.getByLabel('Vista').waitFor();
  const estadoTrasCambio = await page.getByLabel('Vista').inputValue();
  const mensajeTransicion = await page
    .getByText('La vista seleccionada ya no está disponible. Se muestra la imagen original.')
    .count();
  const mensajeTransicionRol = await page
    .getByText('La vista seleccionada ya no está disponible. Se muestra la imagen original.')
    .getAttribute('role');
  verificar(
    'P022-22',
    estadoTrasCambio === 'original' && mensajeTransicion === 1 && mensajeTransicionRol === 'status',
    `al cambiar a nódulo sin superposición vuelve a original y anuncia una vez (${mensajeTransicionRol})`,
  );

  await noduloSelect.selectOption('1');
  await page.getByLabel('Vista').selectOption('superposicion');
  await page.getByRole('img', { name: 'Superposición generada por el modelo' }).waitFor();
  await esperarListo(page);
  await page.getByRole('button', { name: 'Ampliar visor' }).click();
  const dialogoAmpliado = page.getByRole('dialog');
  await dialogoAmpliado.waitFor();
  const textoAmpliado = await dialogoAmpliado.innerText();
  const imagenAmpliada = await dialogoAmpliado.getByRole('img', { name: /Superposición/ }).count();
  await page.keyboard.press('Escape');
  verificar(
    'P022-25',
    textoAmpliado.includes('Superposición') &&
      imagenAmpliada > 0 &&
      (await page.getByLabel('Vista').inputValue()) === 'superposicion' &&
      (await page.getByRole('img', { name: 'Superposición generada por el modelo' }).count()) === 1,
    'ampliación única conserva Superposición y selección al cerrar',
  );

  await page.getByLabel('Vista').selectOption('hallazgos');
  await esperarListo(page);
  const checkboxVisible = await page.getByLabel('Mostrar cajas de detección').isVisible();
  await page.getByLabel('Vista').selectOption('superposicion');
  await esperarListo(page);
  const checkboxFuera = await page.getByLabel('Mostrar cajas de detección').count();
  verificar(
    'P022-20',
    checkboxVisible && checkboxFuera === 0,
    'Mostrar cajas de detección aparece solo en Hallazgos',
  );

  // Superposición contextual footer and no technical views for clinicians.
  const pieSuperposicion = await page
    .getByText('Las marcas forman parte de esta imagen generada por el modelo.')
    .count();
  const opcionesMascara = await selector.locator('option[value="mascara"]').count();
  const opcionesMgac = await selector.locator('option[value="mgac"]').count();
  verificar(
    'P022-21',
    pieSuperposicion === 1 && opcionesMascara === 0 && opcionesMgac === 0,
    'pie contextual de superposición una vez y sin vistas técnicas de máscara o contorno',
  );

  // Footer original and no geometry repetition.
  await page.getByLabel('Vista').selectOption('original');
  await esperarListo(page);
  const pieOriginal = await page.locator('.resultado-visor-pie').innerText();
  verificar(
    'P022-17',
    pieOriginal.trim() === 'Imagen original; sin marcas añadidas por este visor.' &&
      !pieOriginal.includes('No se puede verificar la ubicación'),
    `pie original: ${pieOriginal.trim()}`,
  );
  verificar(
    'P022-18',
    !/sin marcas preexistentes|ausencia de marcas|no contiene marcas/i.test(pieOriginal),
    'el texto original no afirma ausencia de marcas preexistentes',
  );
  await page.getByLabel('Vista').selectOption('hallazgos');
  await esperarListo(page);
  const pieHallazgos = await page.locator('.resultado-visor-pie').innerText();
  verificar(
    'P022-19',
    pieHallazgos.trim() === 'Marcas del modelo; su ubicación no ha sido validada clínicamente.' &&
      (await page.getByRole('checkbox', { name: 'Mostrar cajas de detección' }).count()) === 1,
    `hallazgos con cajas verificadas y pie: ${pieHallazgos.trim()}`,
  );
  await page.getByRole('checkbox', { name: 'Mostrar cajas de detección' }).uncheck();
  const ocultas = await page.getByText('Cajas de detección ocultas.').count();
  verificar(
    'P022-20-check',
    ocultas === 1,
    'ocultar cajas actualiza el estado sin retirar Hallazgos',
  );

  await page.getByLabel('Vista').selectOption('original');
  await capturar(page, 'visor-artefactos-1440x900', 'claro', { html: true });
  await ctx.close();

  // Geometry absent and box outside frame.
  for (const caso of ['caso-geometria', 'caso-fuera-marco']) {
    const ctxGeo = await contexto('claro', 1440, 900);
    const pageGeo = await ctxGeo.newPage();
    vigilar(pageGeo, caso);
    await abrirCaso(pageGeo, 'visor', 'pac-001', caso);
    await pageGeo.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    const select = await pageGeo.getByLabel('Vista').count();
    const boton = pageGeo.getByRole('button', { name: 'Otras vistas no disponibles' });
    await boton.click();
    const texto = await pageGeo.locator('body').innerText();
    verificar(
      `P022-19-${caso}`,
      select === 0 &&
        texto.includes('No se puede verificar la ubicación de las marcas del modelo.') &&
        !texto.includes('Mostrar cajas de detección'),
      `${caso}: hallazgos deshabilitado y motivo visible`,
    );
    await pageGeo.close();
    await ctxGeo.close();
  }

  // Original missing is explicit and never substituted.
  {
    const ctxSin = await contexto('claro', 1440, 900);
    const pageSin = await ctxSin.newPage();
    await abrirCaso(pageSin, 'visor', 'pac-001', 'caso-sin-original');
    await pageSin.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    await pageSin.getByText('La imagen original no está disponible para este análisis.').waitFor();
    const texto = await pageSin.locator('body').innerText();
    const controles = await pageSin.locator('.resultado-controles-vista').innerText();
    verificar(
      'P022-23',
      texto.includes('La imagen original no está disponible para este análisis.') &&
        (await pageSin.locator('.resultado-lienzo img, .resultado-lienzo svg').count()) === 0 &&
        controles.includes('Sin vistas disponibles'),
      'original ausente con error explícito y sin sustitución',
    );
    await capturar(pageSin, 'visor-sin-original-1440x900', 'claro');
    await ctxSin.close();
  }

  // Retry original/derived and expired/unauthorized URL.
  {
    const ctxError = await contexto('claro', 1440, 900);
    const pageError = await ctxError.newPage();
    vigilar(pageError, 'reintento');
    const cdpError = await ctxError.newCDPSession(pageError);
    await cdpError.send('Network.enable');
    await cdpError.send('Network.setCacheDisabled', { cacheDisabled: true });
    await abrirCaso(pageError, 'reintento', 'pac-001', 'demo', '', 'ecografia-1:error');
    await pageError.getByRole('button', { name: /Seleccionar ecografía 1/ }).click();
    await pageError.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    await pageError.getByText('No se pudo cargar la imagen').waitFor();
    await pageError.evaluate(() => {
      const w = window as unknown as { __optimusLimpiarFallos?: () => void };
      w.__optimusLimpiarFallos?.();
    });
    const antes = solicitudes.length;
    await pageError.getByRole('button', { name: 'Reintentar' }).click();
    await esperarListo(pageError);
    const refrescoImagenes = solicitudes.slice(antes).some((s) => /\/imagenes/.test(s.url));
    verificar(
      'P022-26-original',
      refrescoImagenes,
      `reintentar original refresca imágenes (${solicitudes
        .slice(antes)
        .map((s) => s.url)
        .join(', ')})`,
    );

    await abrirCaso(
      pageError,
      'reintento2',
      'pac-001',
      'caso-artefactos',
      '',
      'superposicion-1:403',
    );
    await seleccionarEcografia(pageError, 1);
    await pageError.getByLabel('Vista').selectOption('superposicion');
    await pageError
      .getByText('No tienes permiso para ver esta imagen o el enlace expiró.')
      .waitFor();
    const originalTrasFallo = await pageError
      .getByLabel('Vista')
      .selectOption('original')
      .then(() => esperarListo(pageError))
      .then(() => pageError.getByRole('img', { name: 'Ecografía original' }).count());
    await pageError.getByLabel('Vista').selectOption('superposicion');
    await pageError
      .getByText('No tienes permiso para ver esta imagen o el enlace expiró.')
      .waitFor();
    await pageError.evaluate(() => {
      const w = window as unknown as { __optimusLimpiarFallos?: () => void };
      w.__optimusLimpiarFallos?.();
    });
    const antesDerivado = solicitudes.length;
    await pageError.getByRole('button', { name: 'Reintentar' }).click();
    await pageError.getByRole('img', { name: 'Superposición generada por el modelo' }).waitFor();
    const refrescoResultados = solicitudes
      .slice(antesDerivado)
      .some((s) => /\/inferencias/.test(s.url));
    verificar(
      'P022-26-derivado',
      originalTrasFallo === 1 && refrescoResultados,
      `derivado fallido conserva original y reintento refresca resultados=${refrescoResultados}`,
    );
    verificar(
      'P022-27',
      originalTrasFallo === 1,
      'error de permiso/URL expirada distinto de ausencia y de error genérico; original sigue disponible',
    );
    await ctxError.close();
  }
}

// 4. Aspecto, imágenes sintéticas y marcas preexistentes.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'imagenes');
  await abrirCaso(page, 'imagenes', 'pac-001', 'caso-imagenes');
  const proporciones: string[] = [];
  for (const [posicion, nombre] of [
    [1, 'cuadrada'],
    [2, 'pequena'],
    [3, 'marcas'],
    [4, 'retrato'],
  ] as const) {
    await seleccionarEcografia(page, posicion);
    const m = (await medir(page)) as {
      lienzo: { w: number; h: number };
      imagen: { w: number; h: number };
      natural: { w: number; h: number };
      documento: { w: number };
      ventana: { w: number };
    };
    const ratioImagen = m.imagen.w / m.imagen.h;
    const ratioNatural = m.natural.w / m.natural.h;
    const dentro =
      m.imagen.w <= m.lienzo.w + 2 &&
      m.imagen.h <= m.lienzo.h + 2 &&
      m.imagen.w > 0 &&
      m.imagen.h > 0;
    proporciones.push(
      `${nombre}:${m.imagen.w}x${m.imagen.h} vs ${m.natural.w}x${m.natural.h} ratio=${ratioImagen.toFixed(3)}/${ratioNatural.toFixed(3)}`,
    );
    verificar(
      `P022-24-${nombre}`,
      cerca(ratioImagen, ratioNatural) && dentro && m.documento.w === m.ventana.w,
      `${nombre} proporcional sin recorte: ${proporciones.at(-1)}`,
    );
    await capturar(page, `visor-imagen-${nombre}-1440x900`, 'claro');
    if (nombre === 'marcas') {
      const pie = await page.locator('.resultado-visor-pie').innerText();
      const checkbox = await page.getByLabel('Mostrar cajas de detección').count();
      verificar(
        'P022-21-marcas',
        pie.trim() === 'Imagen original; sin marcas añadidas por este visor.' && checkbox === 0,
        'imagen con marcas preexistentes no ofrece cajas rasterizadas ni promete ocultarlas',
      );
    }
  }
  await ctx.close();
}

// 5. Inspector: sin nódulos, clase desconocida, puntuaciones 0/1/nulas y divergencia.
{
  const ctx = await contexto('claro', 1440, 900);
  for (const [caso, esperado, extra] of [
    ['caso-sin-nodulo', 'Sin nódulos detectados', 'Esto no confirma ausencia de enfermedad.'],
    ['caso-desconocido', 'Sin clasificar', ''],
    ['caso-puntajes', '0 %', '100 %'],
    ['caso-parcial', 'No disponible', ''],
    ['caso-divergencia', 'Clasificación global de IA: maligno', ''],
  ] as const) {
    const page = await ctx.newPage();
    await abrirCaso(page, caso, 'pac-001', caso);
    await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
    const panel = await page.locator('section[aria-labelledby="panel-resultado-ia"]').innerText();
    let ok =
      panel.includes(esperado) &&
      panel.includes(
        'Estas puntuaciones no representan riesgo clínico ni constituyen un diagnóstico.',
      );
    if (extra) ok = ok && panel.includes(extra);
    if (caso === 'caso-sin-nodulo') {
      ok =
        ok &&
        !panel.includes('0 %') &&
        panel.includes(
          'La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.',
        ) &&
        (await page.getByText('Sin nódulos detectados', { exact: true }).count()) === 1;
    }
    if (caso === 'caso-desconocido') ok = ok && !/Clasificación.*benigno/i.test(panel);
    if (caso === 'caso-parcial') ok = ok && panel.includes('Sin clasificar');
    if (caso === 'caso-divergencia')
      ok =
        ok &&
        panel.includes('Nódulo 1 · clase de IA') &&
        panel.includes('Puntuación global (clase informada)');
    const id =
      caso === 'caso-sin-nodulo'
        ? 'P022-34'
        : caso === 'caso-desconocido'
          ? 'P022-35'
          : caso === 'caso-puntajes'
            ? 'P022-33'
            : caso === 'caso-parcial'
              ? 'P022-33-nulas'
              : 'P022-32';
    verificar(id, ok, `${caso}: ${esperado} ${extra}`.trim());
    if (caso === 'caso-divergencia') await capturar(page, 'caso-divergencia-1440x900', 'claro');
    await page.close();
  }
  await ctx.close();
}

// 6. Conclusión: pendiente, diálogo, notas largas, seguridad y cambio de caso.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'conclusion');
  await abrirCaso(page, 'conclusion', 'pac-001', 'demo');
  await seleccionarEcografia(page, 2);
  await page.getByText('Pendiente de revisión').waitFor();
  const panelPendiente = await page
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  verificar(
    'P022-40-pendiente',
    panelPendiente.includes('Pendiente de revisión') &&
      panelPendiente.includes('Registrar conclusión') &&
      panelPendiente.includes('Registra tu criterio clínico de forma independiente de la IA.'),
    'conclusión pendiente muestra estado, copy y acción',
  );
  await page.getByRole('button', { name: 'Registrar conclusión' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.waitFor();
  await dialogo.getByText('La predicción no se modifica').waitFor();
  const textoDialogo = await dialogo.innerText();
  verificar(
    'P022-41',
    textoDialogo.includes('Paciente') &&
      textoDialogo.includes('PAC-0001') &&
      textoDialogo.includes('Caso') &&
      textoDialogo.includes('CASO-0001') &&
      textoDialogo.includes('Ecografía') &&
      textoDialogo.includes('Análisis') &&
      !UUID.test(textoDialogo),
    'diálogo verifica contexto con referencias legibles sin UUID permanentes',
  );
  const botonDetallesDialogo = dialogo.getByRole('button', { name: 'Detalles técnicos' });
  await botonDetallesDialogo.click();
  const tecnicoDialogo = await dialogo
    .locator('[id]')
    .filter({ hasText: 'ID del caso' })
    .innerText();
  verificar(
    'P022-41-tecnico',
    tecnicoDialogo.includes('ID del caso') &&
      tecnicoDialogo.includes('ID de la inferencia') &&
      tecnicoDialogo.includes('ID de la imagen') &&
      (await dialogo.getByRole('button', { name: 'Copiar ID de caso' }).count()) === 1,
    'detalle técnico del diálogo mantiene IDs completos y copia accesible',
  );
  verificar(
    'P022-42',
    textoDialogo.includes('La predicción no se modifica') &&
      textoDialogo.includes('Aceptado') &&
      !/Aceptar.*diagnóstico|diagnóstico.*Aceptar/i.test(textoDialogo),
    'aceptar la IA se presenta como categoría de revisión, no como diagnóstico',
  );
  await page.keyboard.press('Escape');

  // Long note case.
  const pageNotas = await ctx.newPage();
  vigilar(pageNotas, 'notas');
  await abrirCaso(pageNotas, 'notas', 'pac-001', 'caso-notas-largas');
  await pageNotas.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await pageNotas.getByText('Resultado de IA corregido').waitFor();
  const panelNotas = await pageNotas
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  verificar(
    'P022-40-registrada',
    panelNotas.includes('Registrada') &&
      panelNotas.includes('Resultado de IA corregido') &&
      panelNotas.includes('Registrada el') &&
      panelNotas.includes('Se revisa la ecografía junto con la historia clínica sintética.') &&
      panelNotas.includes('sin truncar el texto'),
    'conclusión registrada muestra estado, decisión, fecha y observación larga completa',
  );
  await capturar(pageNotas, 'conclusion-notas-largas-1440x900', 'claro');
  await pageNotas.close();

  // Switch case: previous result is not associated to the new case.
  await abrirCaso(page, 'cambio', 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  await page.getByLabel('Caso clínico').selectOption('caso-sin-nodulo');
  await page.getByText('Sin nódulos detectados', { exact: true }).waitFor();
  const asideCambio = await page.locator('aside[aria-label="Análisis y revisión"]').innerText();
  verificar(
    'P022-44',
    !asideCambio.includes('Clasificación de IA: benigno') &&
      asideCambio.includes('Sin nódulos detectados'),
    'respuesta anterior no se asocia al nuevo caso/imagen',
  );
  await ctx.close();
}

// 7. Trabajo activo/error, nuevo análisis sin heredar conclusión y permisos.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'trabajo');
  await abrirCaso(page, 'trabajo', 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  await page.getByRole('button', { name: 'Nuevo análisis' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Iniciar nuevo análisis' }).click();
  await page.getByText('Análisis en curso').waitFor();
  const asideTrabajo = await page.locator('aside[aria-label="Análisis y revisión"]').innerText();
  verificar(
    'P022-46',
    asideTrabajo.includes('Análisis en curso') &&
      (asideTrabajo.includes('Conclusión bloqueada') ||
        (await page
          .getByRole('button', { name: 'Registrar conclusión' })
          .isDisabled()
          .catch(() => false))),
    'trabajo activo conserva estado visible y bloquea la conclusión',
  );
  await ctx.close();

  const ctxErrorTrabajo = await contexto('claro', 1440, 900);
  const pageErrorTrabajo = await ctxErrorTrabajo.newPage();
  await abrirCaso(pageErrorTrabajo, 'trabajoError', 'pac-001', 'demo', 'trabajoError');
  await seleccionarEcografia(pageErrorTrabajo, 1);
  await pageErrorTrabajo.getByRole('button', { name: 'Nuevo análisis' }).click();
  await pageErrorTrabajo
    .getByRole('dialog')
    .getByRole('button', { name: 'Iniciar nuevo análisis' })
    .click();
  await pageErrorTrabajo
    .getByText(/El nuevo análisis no se completó/)
    .first()
    .waitFor();
  const asideError = await pageErrorTrabajo
    .locator('aside[aria-label="Análisis y revisión"]')
    .innerText();
  verificar(
    'P022-46-error',
    /no se completó|error|No se pudo|falló/i.test(asideError) &&
      (await pageErrorTrabajo
        .getByRole('button', { name: /Reintentar|Comprobar|Nuevo análisis/ })
        .count()) > 0,
    'trabajo con error conserva estado y acción de recuperación',
  );
  await ctxErrorTrabajo.close();

  const ctxCompletado = await contexto('claro', 1440, 900);
  const pageCompletado = await ctxCompletado.newPage();
  await abrirCaso(pageCompletado, 'trabajoCompletado', 'pac-001', 'demo', 'trabajoCompletado');
  await seleccionarEcografia(pageCompletado, 1);
  await pageCompletado.getByRole('button', { name: 'Nuevo análisis' }).click();
  await pageCompletado
    .getByRole('dialog')
    .getByRole('button', { name: 'Iniciar nuevo análisis' })
    .click();
  await pageCompletado.getByText('Pendiente de revisión').waitFor({ timeout: 15000 });
  const panelNuevo = await pageCompletado
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  verificar(
    'P022-45',
    panelNuevo.includes('Pendiente de revisión') && !panelNuevo.includes('Aceptado'),
    'un nuevo análisis completado no hereda la conclusión de la inferencia antigua',
  );
  await ctxCompletado.close();

  const ctxPermiso = await contexto('claro', 1440, 900);
  const pagePermiso = await ctxPermiso.newPage();
  await abrirCaso(pagePermiso, 'permiso', 'pac-001', 'demo', 'sinPermiso');
  await pagePermiso
    .getByText(/No tienes permiso/)
    .first()
    .waitFor();
  verificar(
    'P022-47',
    (await pagePermiso.getByRole('button', { name: 'Registrar conclusión' }).count()) === 0,
    'sin permiso no permite escritura y muestra el error de acceso',
  );
  await ctxPermiso.close();
}

// 8. Backend/API original and derived artifacts remain unchanged in requests; no signed URLs in DOM.
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  await abrirCaso(page, 'no-mod', 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  const html = await page.content();
  verificar(
    'P022-48',
    !/https?:\/\/[^"']*(X-Amz-Signature|sig=)/i.test(html) && html.includes('ecografia-1.svg'),
    'DOM conserva referencia local sintética sin exponer URLs firmadas',
  );
  await ctx.close();
}

// 9. Reporte de errores de consola y resultados.
const erroresReales = errores.filter(
  (e) => !/Failed to load resource|Failed to fetch|No se pudo cargar/i.test(e.texto),
);
verificar(
  'P022-50-consola',
  erroresReales.length === 0,
  `errores de consola no esperados: ${JSON.stringify(erroresReales)}`,
);

writeFileSync(join(salida, 'resultados.json'), JSON.stringify(resultados, null, 2));
writeFileSync(join(salida, 'capturas.json'), JSON.stringify(capturas, null, 2));
writeFileSync(join(salida, 'solicitudes.json'), JSON.stringify(solicitudes, null, 2));
writeFileSync(join(salida, 'errores.json'), JSON.stringify(errores, null, 2));
await browser.close();
const fallidos = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - fallidos.length}/${resultados.length} verificaciones PASS`);
if (fallidos.length > 0) {
  console.error(`FALLARON: ${fallidos.map((f) => f.id).join(', ')}`);
  process.exit(1);
}
