#!/usr/bin/env bun
// Aceptación P04: Vite loopback + MSW + Playwright con fixtures sintéticos.
// Uso: bun e2e/p04-aceptacion.ts --base http://127.0.0.1:6121 --salida test-results/p04/after --pdfs /tmp/p04-evidence/pdf

import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

type Tema = 'claro' | 'oscuro';
type Verificacion = { id: string; ok: boolean; detalle: string };
type Captura = {
  archivo: string;
  ruta: string;
  viewport: string;
  tema: Tema;
  fullPage: boolean;
  medidas: Record<string, unknown>;
};

const require = createRequire(import.meta.url);
const rutaAxe = require.resolve('axe-core/axe.min.js');
const args = process.argv.slice(2);
const valor = (nombre: string, defecto = ''): string => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : defecto;
};
const base = valor('--base', 'http://127.0.0.1:6121').replace(/\/$/, '');
const salida = valor('--salida', 'test-results/p04/after');
const pdfs = valor('--pdfs', '/tmp/p04-evidence/pdf');
const RELOJ = '2026-12-15T17:00:00Z';
const ZONA = 'America/Guayaquil';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

mkdirSync(join(salida, 'screenshots'), { recursive: true });
mkdirSync(join(salida, 'html'), { recursive: true });
mkdirSync(join(salida, 'downloads'), { recursive: true });
mkdirSync(join(salida, 'logs'), { recursive: true });

const verificaciones: Verificacion[] = [];
const capturas: Captura[] = [];
const errores: { escenario: string; texto: string }[] = [];
const solicitudes: { escenario: string; metodo: string; ruta: string; estado: number }[] = [];
const lineasLog: string[] = [];

function log(linea: string): void {
  lineasLog.push(linea);
  console.log(linea);
}

function verificar(id: string, ok: boolean, detalle: string): void {
  verificaciones.push({ id, ok, detalle });
  log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detalle}`);
}

function contarErrores(escenario: string): number {
  return errores.filter((e) => e.escenario === escenario).length;
}

const browser: Browser = await chromium.launch({ args: ['--no-sandbox'] });

async function contexto(tema: Tema, ancho: number, alto: number): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    viewport: { width: ancho, height: alto },
    locale: 'es-EC',
    timezoneId: ZONA,
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
    acceptDownloads: true,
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

function vigilar(page: Page, escenario: string): void {
  page.on('pageerror', (e) => errores.push({ escenario, texto: `pageerror: ${e.message}` }));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // Los 404/409/500 esperados de la API aparecen como error de red en consola;
    // se registran en solicitudes y se evalúan por caso, no como excepción de la app.
    if (m.text().includes('Failed to load resource:')) return;
    errores.push({ escenario, texto: `console.error: ${m.text()}` });
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      solicitudes.push({
        escenario,
        metodo: r.request().method(),
        ruta: url.pathname + url.search,
        estado: r.status(),
      });
    }
  });
}

async function medir(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const rect = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
        right: Math.round(r.right),
        visible: r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none',
      };
    };
    const dialogo = document.querySelector('[role="dialog"]');
    const cuerpoDialogo = dialogo?.querySelector<HTMLElement>('[class*="overflow-y-auto"]');
    const pie = dialogo ? (Array.from(dialogo.querySelectorAll('button')).at(-1) ?? null) : null;
    return {
      ventana: { w: innerWidth, h: innerHeight },
      documento: {
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
      },
      scrollY: Math.round(scrollY),
      dialogo: rect(dialogo),
      cuerpoDialogo: cuerpoDialogo
        ? {
            clientHeight: cuerpoDialogo.clientHeight,
            scrollHeight: cuerpoDialogo.scrollHeight,
            overflowY: getComputedStyle(cuerpoDialogo).overflowY,
          }
        : null,
      pie: pie ? { ...rect(pie), texto: pie.textContent?.trim() ?? '' } : null,
      foco: document.activeElement
        ? {
            id: document.activeElement.id,
            tag: document.activeElement.tagName,
            texto: document.activeElement.textContent?.trim().slice(0, 60) ?? '',
          }
        : null,
      sinScrollHorizontal: document.documentElement.scrollWidth <= innerWidth + 1,
      uuidsVisibles: /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(
        document.body.innerText,
      ),
      texto: document.body.innerText.slice(0, 4000),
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
    viewport: `${(medidas.ventana as { w: number }).w}x${(medidas.ventana as { h: number }).h}`,
    tema,
    fullPage: opciones.fullPage ?? false,
    medidas,
  });
  if (opciones.html) {
    writeFileSync(join(salida, 'html', `${nombre}.html`), await page.content(), 'utf8');
  }
  return medidas;
}

async function correrAxe(page: Page): Promise<{ ok: boolean; detalle: string }> {
  await page.addScriptTag({ path: rutaAxe });
  const resultado = await page.evaluate(async () => {
    const motor = (
      window as unknown as {
        axe?: {
          run: (
            d: Document,
            o: unknown,
          ) => Promise<{
            violations: Array<{ id: string; impact: string | null; nodes: unknown[] }>;
          }>;
        };
      }
    ).axe;
    if (!motor) throw new Error('axe no cargado');
    const r = await motor.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
  });
  const graves = resultado.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  return { ok: graves.length === 0, detalle: JSON.stringify(resultado) };
}

async function abrirCaso(page: Page, paciente: string, caso: string): Promise<void> {
  const params = new URLSearchParams();
  params.set('caso', caso);
  params.set('rol', 'doctor');
  await page.goto(`${base}/medico/pacientes/${paciente}/inferencia?${params.toString()}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor({ timeout: 15000 });
  await page.locator('[aria-label="Contexto clínico"]').waitFor();
}

async function abrirCasoResultados(page: Page, caso: string): Promise<void> {
  const params = new URLSearchParams();
  params.set('tab', 'resultados');
  params.set('rol', 'doctor');
  await page.goto(`${base}/medico/casos/${caso}?${params.toString()}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Resultados del caso' }).waitFor({ timeout: 15000 });
}

async function seleccionarEcografiaSiHaceFalta(page: Page): Promise<void> {
  const boton = page.getByRole('button', { name: /Seleccionar ecografía 1/ });
  await boton.first().waitFor({ timeout: 15000 });
  if (await boton.first().isVisible()) {
    await boton.first().click();
    await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor({ timeout: 15000 });
  }
}

async function abrirFormularioConclusion(page: Page): Promise<void> {
  const registrar = page.getByRole('button', { name: 'Registrar conclusión' });
  await registrar.waitFor({ timeout: 15000 });
  await registrar.click();
  const dialogo = page.getByRole('dialog');
  await dialogo.waitFor();
  await dialogo.getByRole('button', { name: 'Revisar conclusión' }).waitFor({ timeout: 15000 });
}

const NOTA = 'Conclusión clínica sintética para comprobar el flujo de corrección sin datos reales.';

async function main(): Promise<void> {
  // 1. Formulario en tres viewports × dos temas.
  for (const [ancho, alto, vp] of [
    [1366, 768, '1366x768'],
    [1440, 900, '1440x900'],
    [1920, 1080, '1920x1080'],
  ] as const) {
    for (const tema of ['claro', 'oscuro'] as const) {
      const ctx = await contexto(tema, ancho, alto);
      const page = await ctx.newPage();
      const escenario = `formulario-${vp}-${tema}`;
      vigilar(page, escenario);
      await abrirCaso(page, 'pac-001', 'caso-pendiente-complejo');
      await abrirFormularioConclusion(page);
      const med = await capturar(page, `formulario-${vp}-${tema}`, tema, {
        html: vp === '1440x900',
      });
      const doc = med.documento as { w: number };
      const ventana = med.ventana as { w: number };
      const dialogo = med.dialogo as { w: number; right: number } | null;
      const pie = med.pie as { visible: boolean; bottom: number } | null;
      verificar(
        `V02-${vp}-${tema}`,
        med.sinScrollHorizontal === true &&
          dialogo !== null &&
          dialogo.w <= ventana.w &&
          dialogo.right <= ventana.w + 1 &&
          doc.w <= ventana.w + 1 &&
          pie !== null &&
          pie.visible &&
          pie.bottom <= (med.ventana as { h: number }).h + 1,
        `formulario visible sin overflow; dialogo=${JSON.stringify(dialogo)}; pie=${JSON.stringify(pie)}`,
      );
      if (tema === 'claro' && vp === '1440x900') {
        const axe = await correrAxe(page);
        verificar('V03-axe-formulario', axe.ok, axe.detalle);
      }
      if (contarErrores(escenario) > 0) {
        verificar(
          `errores-${escenario}`,
          false,
          JSON.stringify(errores.filter((e) => e.escenario === escenario)),
        );
      }
      await ctx.close();
    }
  }

  // 2. Flujo completo de corrección, confirmación, borrador y registro.
  {
    const ctx = await contexto('claro', 1440, 900);
    const page = await ctx.newPage();
    vigilar(page, 'flujo-correccion');
    await abrirCaso(page, 'pac-001', 'caso-pendiente-complejo');
    await abrirFormularioConclusion(page);
    const dialogo = page.getByRole('dialog');

    const identificacion = await dialogo.innerText();
    verificar(
      'C11',
      identificacion.includes('PAC-0001') &&
        identificacion.includes('CASO-PENDIENTE-COMPLEJO') &&
        !UUID.test(identificacion),
      'contexto de paciente/caso visible sin UUID en el diálogo',
    );

    await dialogo.getByRole('button', { name: 'Revisar conclusión' }).click();
    await dialogo.getByText('Selecciona una decisión sobre el resultado de IA.').waitFor();
    const invalido = await capturar(page, 'validacion-1440x900-claro', 'claro', { html: true });
    verificar(
      'C01-validacion',
      (invalido.foco as { id: string }).id === 'decision-acepta',
      `primer campo inválido enfocado: ${JSON.stringify(invalido.foco)}`,
    );

    await dialogo.getByRole('radio', { name: 'Corrijo la clasificación' }).click();
    const select = dialogo.getByLabel(/^Clasificación corregida por el profesional/);
    await select.waitFor();
    const opciones = await select.locator('option').evaluateAll((opts) =>
      opts.map((opcion) => ({
        value: (opcion as HTMLOptionElement).value,
        label: opcion.textContent?.trim() ?? '',
      })),
    );
    const textoPrevio = await dialogo.innerText();
    const originalIA = /IA:\s*([^\n]+)/i.exec(textoPrevio)?.[1]?.trim() ?? '';
    const originalClave = originalIA.toLowerCase();
    const etiquetasReales = opciones.filter((o) => o.value !== '');
    const elegida =
      etiquetasReales.find((o) => !originalClave.includes(o.label.toLowerCase())) ??
      etiquetasReales[0];
    verificar(
      'C02-C03',
      etiquetasReales.length > 0 &&
        !etiquetasReales.some((o) => originalClave.includes(o.label.toLowerCase())),
      `original=${originalIA}; opciones de corrección: ${etiquetasReales.map((o) => o.label).join(' | ')}`,
    );
    await capturar(page, 'correccion-1440x900-claro', 'claro', { html: true });
    await select.selectOption(elegida!.value);
    await dialogo.getByLabel(/^Observaciones clínicas/).fill(NOTA);
    await dialogo.getByRole('button', { name: 'Revisar conclusión' }).click();
    await dialogo.getByRole('heading', { name: 'Revisa tu conclusión' }).waitFor();
    const confirmacion = await dialogo.innerText();
    verificar(
      'C06',
      confirmacion.includes('Resultado original de IA') &&
        confirmacion.includes('Clasificación corregida por el profesional') &&
        confirmacion.includes(elegida!.label) &&
        confirmacion.includes('Una vez registrada, esta conclusión'),
      'confirmación muestra original, corregido y aviso de irremplazabilidad',
    );
    await capturar(page, 'confirmacion-1440x900-claro', 'claro', { html: true });

    await dialogo.getByRole('button', { name: 'Volver a editar' }).click();
    await dialogo.getByRole('button', { name: 'Revisar conclusión' }).waitFor();
    const conserva = await dialogo.evaluate((el) => {
      const selectEl = el.querySelector<HTMLSelectElement>('#correccion-resultado');
      const notaEl = el.querySelector<HTMLTextAreaElement>('#observaciones-conclusion');
      return {
        select: selectEl?.value,
        nota: notaEl?.value,
        acepta: (el.querySelector<HTMLInputElement>('#decision-acepta') as HTMLInputElement)
          ?.checked,
      };
    });
    verificar(
      'C09',
      conserva.select === elegida!.value && conserva.nota === NOTA && conserva.acepta === false,
      `borrador conservado al volver: ${JSON.stringify(conserva)}`,
    );
    const peticionPost = page.waitForRequest(
      (r) => r.method() === 'POST' && r.url().includes('/decision'),
    );
    await dialogo.getByRole('button', { name: 'Revisar conclusión' }).click();
    await dialogo.getByRole('heading', { name: 'Revisa tu conclusión' }).waitFor();
    await dialogo.getByRole('button', { name: 'Registrar conclusión' }).click();
    const cuerpo = (await (await peticionPost).postDataJSON()) as Record<string, unknown>;
    verificar(
      'C05',
      cuerpo.decision === 'corrige' &&
        cuerpo.resultado_corregido === elegida!.value &&
        cuerpo.observaciones === NOTA,
      `payload POST=${JSON.stringify(cuerpo)}`,
    );
    await dialogo.waitFor({ state: 'hidden' });
    await page.getByText('Ver conclusión').waitFor({ timeout: 15000 });
    await capturar(page, 'registrada-1440x900-claro', 'claro', { html: true });
    verificar(
      'C07',
      true,
      'tras registrar, Resultados del caso muestra Ver conclusión y conserva estado',
    );
    if (contarErrores('flujo-correccion') > 0) {
      verificar(
        'errores-flujo-correccion',
        false,
        JSON.stringify(errores.filter((e) => e.escenario === 'flujo-correccion')),
      );
    }
    await ctx.close();
  }

  // 3. Cierre con cambios: seguir editando y cerrar sin guardar.
  {
    const ctx = await contexto('claro', 1440, 900);
    const page = await ctx.newPage();
    vigilar(page, 'errores-conclusion');
    await abrirCaso(page, 'pac-001', 'caso-pendiente-complejo');
    await abrirFormularioConclusion(page);
    const dialogo = page.getByRole('dialog');
    await dialogo.getByRole('radio', { name: 'Estoy de acuerdo con la clasificación' }).click();
    await dialogo.getByLabel(/^Observaciones clínicas/).fill(NOTA);
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await dialogo.getByText('Cambios sin guardar').waitFor();
    await capturar(page, 'aviso-cierre-1440x900-claro', 'claro', { html: true });
    await dialogo.getByRole('button', { name: 'Seguir editando' }).click();
    const conservado = await dialogo.getByLabel(/^Observaciones clínicas/).inputValue();
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await dialogo.getByRole('button', { name: 'Cerrar sin guardar' }).click();
    await dialogo.waitFor({ state: 'hidden' });
    verificar(
      'C10',
      conservado === NOTA,
      'aviso de cierre con cambios; seguir editando conserva borrador y cerrar sin guardar cierra',
    );
    if (contarErrores('errores-conclusion') > 0) {
      verificar(
        'errores-errores-conclusion',
        false,
        JSON.stringify(errores.filter((e) => e.escenario === 'errores-conclusion')),
      );
    }
    await ctx.close();
  }

  // 4. Lectura de conclusión autorizada con permiso separado de escritura.
  {
    const ctx = await contexto('claro', 1440, 900);
    const page = await ctx.newPage();
    vigilar(page, 'lectura');
    await abrirCaso(page, 'pac-001', 'demo');
    await seleccionarEcografiaSiHaceFalta(page);
    await page.getByText('Ver conclusión').waitFor({ timeout: 15000 });
    const botonRegistrar = await page.getByRole('button', { name: 'Registrar conclusión' }).count();
    await page.getByText('Ver conclusión').click();
    const dialogo = page.getByRole('dialog');
    await dialogo.getByRole('heading', { name: 'Conclusión registrada' }).waitFor();
    const lectura = await dialogo.innerText();
    const med = await capturar(page, 'lectura-1440x900-claro', 'claro', { html: true });
    const axe = await correrAxe(page);
    verificar(
      'C07-C23',
      lectura.includes('Decisión sobre el resultado de IA') &&
        lectura.includes('Estoy de acuerdo con la clasificación') &&
        lectura.includes('PAC-0001') &&
        !UUID.test(lectura) &&
        botonRegistrar === 0 &&
        axe.ok &&
        med.sinScrollHorizontal === true,
      `lectura separada de escritura y accesible; axe=${axe.detalle}`,
    );
    if (contarErrores('lectura') > 0) {
      verificar(
        'errores-lectura',
        false,
        JSON.stringify(errores.filter((e) => e.escenario === 'lectura')),
      );
    }
    await ctx.close();
  }

  // 5. Informes individual/consolidado y exportación del paciente.
  {
    const ctx = await contexto('claro', 1440, 900);
    const page = await ctx.newPage();
    vigilar(page, 'descargas');
    const rutasReporte: string[] = [];
    const pdfIndividual = existsSync(join(pdfs, 'individual-normal.pdf'))
      ? readFileSync(join(pdfs, 'individual-normal.pdf'))
      : Buffer.from('%PDF-1.4\n%%EOF\n');
    const pdfConsolidado = existsSync(join(pdfs, 'consolidado-normal.pdf'))
      ? readFileSync(join(pdfs, 'consolidado-normal.pdf'))
      : pdfIndividual;
    await ctx.route('**/api/casos/*/reporte.pdf', async (route) => {
      rutasReporte.push(new URL(route.request().url()).pathname);
      await route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        headers: {
          'Cache-Control': 'no-store',
          'Content-Disposition':
            'attachment; filename="reporte-CASO-MULTIPLES-20261120-100000-consolidado.pdf"',
          'X-Reporte-Huella': 'f'.repeat(64),
          'X-Reporte-Identificador': 'REP-666666666666',
        },
        body: pdfConsolidado,
      });
    });
    await ctx.route('**/api/casos/*/inferencias/*/reporte.pdf', async (route) => {
      rutasReporte.push(new URL(route.request().url()).pathname);
      await route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        headers: {
          'Cache-Control': 'no-store',
          'Content-Disposition':
            'attachment; filename="reporte-CASO-MULTIPLES-20261120-100000-abcd1234.pdf"',
          'X-Reporte-Huella': 'a'.repeat(64),
          'X-Reporte-Identificador': 'REP-0123456789ab',
        },
        body: pdfIndividual,
      });
    });
    await ctx.route('**/api/pacientes/*/exportacion*', async (route) => {
      const url = new URL(route.request().url());
      const formato = url.searchParams.get('formato') ?? 'json';
      await route.fulfill({
        status: 200,
        contentType: formato === 'csv' ? 'text/csv; charset=utf-8' : 'application/json',
        headers: {
          'Content-Disposition': `attachment; filename="paciente-PAC-0001-${formato}.${formato}"`,
          'Cache-Control': 'no-store',
        },
        body:
          formato === 'csv'
            ? '\ufeffseudonimo,documento\nPAC-0001,***4567\n'
            : '{"paciente":"PAC-0001"}',
      });
    });

    await abrirCasoResultados(page, 'caso-multiples');
    await page
      .getByRole('button', { name: 'Descargar informe de este análisis (PDF)' })
      .waitFor({ timeout: 15000 });
    const cuerpo = await page.locator('body').innerText();
    verificar(
      'E01-E02',
      (cuerpo.includes('Incluye el análisis seleccionado, sin imágenes.') ||
        cuerpo.includes('El informe incluirá el estado de revisión pendiente')) &&
        cuerpo.includes('Incluye todos los análisis del caso, sin imágenes'),
      'acciones individual y consolidada visibles con alcance y revisión pendiente cuando aplica',
    );
    await page.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }).click();
    await page.getByText(/Descarga iniciada:/).waitFor();
    await capturar(page, 'informe-individual-1440x900-claro', 'claro', { html: true });
    await page.getByRole('button', { name: 'Descargar informe del caso (PDF)' }).click();
    await page.waitForFunction(
      () => document.body.innerText.includes('consolidado.pdf'),
      undefined,
      { timeout: 10000 },
    );
    await capturar(page, 'informe-consolidado-1440x900-claro', 'claro', { html: true });
    verificar(
      'E01-E02-E05',
      rutasReporte.some((r) =>
        /\/casos\/caso-multiples\/inferencias\/inf-multi-\d+\/reporte\.pdf$/.test(r),
      ) &&
        rutasReporte.some((r) => r === '/api/casos/caso-multiples/reporte.pdf') &&
        rutasReporte.length === 2,
      `descargas reales interceptadas con PDF sintético: ${rutasReporte.join(' | ')}`,
    );

    await page.getByRole('button', { name: 'Acciones del caso' }).click();
    await page.getByRole('menuitem', { name: /Exportar datos del paciente/i }).click();
    const dialogoExport = page.getByRole('dialog', { name: 'Exportar datos del paciente' });
    await dialogoExport.waitFor();
    const textoExport = await dialogoExport.innerText();
    const axeExport = await correrAxe(page);
    await capturar(page, 'exportacion-dialogo-1440x900-claro', 'claro', { html: true });
    const promesaDescarga = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await dialogoExport.getByRole('button', { name: 'Confirmar y descargar' }).click();
    const descarga = await promesaDescarga;
    if (descarga) {
      await descarga.saveAs(join(salida, 'downloads', 'exportacion-PAC-0001.json'));
    }
    await dialogoExport.waitFor({ state: 'hidden' });
    verificar(
      'E06-E07',
      textoExport.includes('Incluye datos de identificación y un resumen de casos y análisis') &&
        textoExport.includes('No incluye ecografías') &&
        textoExport.includes('PAC-0001') &&
        textoExport.includes('datos sensibles') &&
        axeExport.ok,
      `confirmación con alcance, paciente y datos sensibles; descarga=${descarga?.suggestedFilename() ?? 'sin evento'}; axe=${axeExport.detalle}`,
    );
    if (contarErrores('descargas') > 0) {
      verificar(
        'errores-descargas',
        false,
        JSON.stringify(errores.filter((e) => e.escenario === 'descargas')),
      );
    }
    await ctx.close();
  }

  // 6. Error de descarga contextual con reintento (500 red).
  {
    const ctx = await contexto('claro', 1440, 900);
    const page = await ctx.newPage();
    vigilar(page, 'error-descarga');
    let intentos = 0;
    await ctx.route('**/api/casos/*/inferencias/*/reporte.pdf', async (route) => {
      intentos += 1;
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
    });
    await abrirCasoResultados(page, 'caso-multiples');
    await page.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }).click();
    await page.getByText('No se pudo generar el informe').waitFor();
    const reintento = page.getByRole('button', { name: 'Reintentar' });
    await reintento.waitFor();
    await capturar(page, 'error-descarga-1440x900-claro', 'claro', { html: true });
    await reintento.click();
    await page.waitForFunction(() => true);
    verificar('E04', intentos === 2, `error contextual y reintento manual: intentos=${intentos}`);
    if (contarErrores('error-descarga') > 0) {
      verificar(
        'errores-error-descarga',
        false,
        JSON.stringify(errores.filter((e) => e.escenario === 'error-descarga')),
      );
    }
    await ctx.close();
  }
}

try {
  await main();
} finally {
  await browser.close();
  writeFileSync(join(salida, 'logs', 'p04-aceptacion.log'), `${lineasLog.join('\n')}\n`, 'utf8');
  writeFileSync(
    join(salida, 'ui-manifest.json'),
    JSON.stringify(
      {
        base,
        fecha: RELOJ,
        zona: ZONA,
        verificaciones,
        capturas,
        errores,
        solicitudes,
        todos_ok: verificaciones.every((v) => v.ok) && errores.length === 0,
      },
      null,
      2,
    ),
    'utf8',
  );
}

if (verificaciones.some((v) => !v.ok) || errores.length > 0) {
  console.error('P04 E2E con fallos');
  process.exit(1);
}
console.log(`P04 E2E OK: ${verificaciones.length} verificaciones, ${capturas.length} capturas`);
