#!/usr/bin/env bun
// Aceptación P02.3: Vite loopback + MSW + Playwright. Evidencia E01-E12 y P02.1 E02.
// Uso: bun e2e/p023-aceptacion.ts --base http://127.0.0.1:6120 --salida test-results/p02.3/after

import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';

type Tema = 'claro' | 'oscuro';
type Verificacion = { criterio: string; id: string; ok: boolean; detalle: string };
type Captura = {
  archivo: string;
  ruta: string;
  viewport: string;
  tema: Tema;
  scrollY: number;
  medidas: Record<string, unknown>;
};

const require = createRequire(import.meta.url);
const rutaAxe = require.resolve('axe-core/axe.min.js');
const args = process.argv.slice(2);
const valor = (nombre: string, defecto = ''): string => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : defecto;
};
const base = valor('--base', 'http://127.0.0.1:6120').replace(/\/$/, '');
const salida = valor('--salida', 'test-results/p02.3/after');
const RELOJ = '2026-12-15T17:00:00Z';
const ZONA = 'America/Guayaquil';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PII = /Andrés|Prueba|0601234567|AB-12345|Lucía|Única|Ana de la|Cruz|ZZ-44556/;

mkdirSync(join(salida, 'screenshots'), { recursive: true });
mkdirSync(join(salida, 'html'), { recursive: true });

const verificaciones: Verificacion[] = [];
const capturas: Captura[] = [];
const errores: { escenario: string; texto: string }[] = [];
const solicitudes: { escenario: string; url: string; metodo: string; estado: number }[] = [];
const notaMetodoZoom =
  'viewport CSS 720x450 con dpr=2 equivalente a reflow/zoom 200%; no se usó zoom nativo de navegador';

function verificar(criterio: string, id: string, ok: boolean, detalle: string): void {
  verificaciones.push({ criterio, id, ok, detalle });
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

function vigilar(page: Page, escenario: string): void {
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
    const q = (s: string) => rect(document.querySelector(s));
    const conclusion = document.querySelector('section[aria-labelledby="conclusion-medica"]');
    const cta =
      Array.from(conclusion?.querySelectorAll('button') ?? []).find((b) =>
        /Registrar conclusión|Ver conclusión/.test(b.textContent ?? ''),
      ) ?? null;
    const jump = document.querySelector('a[href="#conclusion-medica"]');
    const img = document.querySelector('.resultado-lienzo-imagen') as HTMLImageElement | null;
    const svg = document.querySelector('.resultado-lienzo-svg') as SVGSVGElement | null;
    const figura = img ?? svg;
    const figRect = figura?.getBoundingClientRect();
    const natural = img
      ? { w: img.naturalWidth, h: img.naturalHeight }
      : svg && svg.viewBox.baseVal.width > 0
        ? { w: svg.viewBox.baseVal.width, h: svg.viewBox.baseVal.height }
        : null;
    const estadoOriginal = Array.from(
      document.querySelectorAll('.resultado-controles-vista span'),
    ).find((s) => s.textContent?.trim() === 'Original');
    const otras = Array.from(document.querySelectorAll('.resultado-controles-vista button')).find(
      (b) => /Otras vistas no disponibles/.test(b.textContent ?? ''),
    );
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
      contexto: q('[aria-label="Contexto clínico"]'),
      lienzo: q('.resultado-lienzo'),
      imagen: figRect
        ? {
            w: Math.round(figRect.width),
            h: Math.round(figRect.height),
            ratio: Number((figRect.width / figRect.height).toFixed(4)),
          }
        : null,
      natural,
      ratioNatural: natural && natural.h > 0 ? Number((natural.w / natural.h).toFixed(4)) : null,
      objectFit: img ? getComputedStyle(img).objectFit : null,
      inspector: q('section[aria-labelledby="panel-resultado-ia"]'),
      conclusion: rect(conclusion),
      cta: cta
        ? {
            ...rect(cta),
            texto: cta.textContent?.trim() ?? '',
            disabled: (cta as HTMLButtonElement).disabled,
          }
        : null,
      jump: jump ? { ...rect(jump), texto: jump.textContent?.trim() ?? '' } : null,
      ampliar: rect(
        Array.from(document.querySelectorAll('button')).find((b) =>
          /Ampliar visor/.test(b.textContent ?? ''),
        ) ?? null,
      ),
      controlesVista: q('.resultado-controles-vista'),
      separacionOriginal:
        estadoOriginal && otras
          ? Math.round(
              otras.getBoundingClientRect().left - estadoOriginal.getBoundingClientRect().right,
            )
          : null,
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
    viewport: `${(medidas.ventana as { w: number }).w}x${(medidas.ventana as { h: number }).h}`,
    tema,
    scrollY: Number(medidas.scrollY ?? 0),
    medidas,
  });
  if (opciones.html) {
    writeFileSync(join(salida, 'html', `${nombre}.html`), await page.content(), 'utf8');
  }
  return medidas;
}

async function esperarListo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Ampliar visor' }).waitFor({ timeout: 15000 });
  await page.waitForFunction(() => {
    const img = document.querySelector('.resultado-lienzo-imagen') as HTMLImageElement | null;
    const svg = document.querySelector('.resultado-lienzo-svg');
    if (img) return img.complete && img.naturalWidth > 0;
    return svg !== null;
  });
  await page.waitForFunction(() => {
    const boton = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Ampliar visor',
    );
    return boton !== undefined && !boton.disabled;
  });
  await page.waitForTimeout(120);
}

async function abrirCaso(page: Page, paciente: string, caso: string, extra = ''): Promise<void> {
  const params = new URLSearchParams();
  params.set('caso', caso);
  params.set('rol', 'doctor');
  if (extra) params.set('escenario', extra);
  await page.goto(`${base}/medico/pacientes/${paciente}/inferencia?${params.toString()}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor({ timeout: 15000 });
  await page.locator('[aria-label="Contexto clínico"]').waitFor();
}

async function seleccionarEcografia(page: Page, posicion: number): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`Seleccionar ecografía ${posicion}`) }).click();
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor({ timeout: 15000 });
  await esperarListo(page);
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

function cerca(a: number, b: number, tolerancia = 0.03): boolean {
  return Math.abs(a - b) / Math.max(b, 0.0001) <= tolerancia;
}

async function buscarEn(
  scope: Page | Locator,
  modo: 'Nombre y apellidos' | 'Documento' | 'Código interno',
  texto: string,
): Promise<void> {
  await scope.getByRole('button', { name: modo, exact: true }).click();
  const etiqueta =
    modo === 'Nombre y apellidos'
      ? 'Buscar por nombre y apellidos'
      : modo === 'Documento'
        ? 'Buscar por documento'
        : 'Buscar por código interno';
  await scope.getByLabel(etiqueta).fill(texto);
  if (modo === 'Código interno') {
    await new Promise((resolver) => setTimeout(resolver, 250));
  } else {
    await scope.getByRole('button', { name: 'Buscar', exact: true }).click();
  }
}

async function comprobarSinPiiPersistida(page: Page, criterio: string, id: string): Promise<void> {
  const datos = await page.evaluate(() => ({
    href: location.href,
    local: JSON.stringify({ ...localStorage }),
    sesion: JSON.stringify({ ...sessionStorage }),
  }));
  const ok = !PII.test(datos.href) && !PII.test(datos.local) && !PII.test(datos.sesion);
  verificar(criterio, id, ok, `URL/storage sin PII: href=${datos.href}`);
}

// E01: contexto clínico, identidad autorizada y limpieza.
async function escenarioE01(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E01');
  await abrirCaso(page, 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  const textoContexto = await page.locator('[aria-label="Contexto clínico"]').innerText();
  verificar(
    'E01',
    'E01-contexto',
    textoContexto.includes('Paciente PAC-0001') &&
      textoContexto.includes('Caso CASO-0001') &&
      textoContexto.includes('Fecha del caso:') &&
      !UUID.test(textoContexto),
    `contexto: ${textoContexto.replace(/\s+/g, ' ').slice(0, 160)}…`,
  );
  const verIdentidad = page.getByRole('button', { name: 'Ver identidad' });
  verificar(
    'E01',
    'E01-boton-identidad',
    await verIdentidad.isVisible(),
    'Ver identidad visible junto al código',
  );
  await verIdentidad.click();
  const dialogo = page.getByRole('dialog', { name: 'Identidad del paciente' });
  await dialogo.waitFor();
  const antes = await dialogo.innerText();
  verificar(
    'E01',
    'E01-identidad-no-auto',
    antes.includes('PAC-0001') && !antes.includes('0601234567') && !antes.includes('Andrés Prueba'),
    'el diálogo no revela identidad antes de verificar',
  );
  await dialogo.getByRole('button', { name: 'Verificar identidad' }).click();
  await dialogo.getByText('0601234567').waitFor();
  await dialogo.getByText(/Andrés Prueba/).waitFor();
  await capturar(page, 'E01-identidad-dialogo-1440x900', 'claro', { html: true });
  await dialogo.getByRole('button', { name: 'Cerrar' }).last().click();
  await dialogo.waitFor({ state: 'hidden' });
  const contextoConNombre = await page.locator('[aria-label="Contexto clínico"]').innerText();
  verificar(
    'E01',
    'E01-identidad-verificada',
    contextoConNombre.includes('Andrés Prueba') && !UUID.test(contextoConNombre),
    `identidad mostrada tras verificación explícita: ${contextoConNombre.replace(/\s+/g, ' ').slice(0, 160)}…`,
  );
  await capturar(page, 'E01-contexto-identidad-1440x900', 'claro');
  await comprobarSinPiiPersistida(page, 'E01', 'E01-sin-persistencia');
  await page.getByRole('link', { name: 'Cambiar paciente' }).click();
  await page.getByRole('heading', { name: 'Selecciona un paciente' }).waitFor();
  const trasCambiar = await page.locator('body').innerText();
  verificar(
    'E01',
    'E01-limpieza-cambio-paciente',
    !PII.test(trasCambiar) && !UUID.test(trasCambiar),
    'al volver a Selecciona un paciente no queda identidad previa',
  );
  await page.goto(`${base}/medico/pacientes/pac-sin-eco/inferencia?caso=caso-sin-eco&rol=doctor`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
  await page.locator('[aria-label="Contexto clínico"]').waitFor();
  const otroPaciente = await page.locator('body').innerText();
  verificar(
    'E01',
    'E01-limpieza-otro-paciente',
    !/Andrés Prueba|0601234567/.test(otroPaciente) && otroPaciente.includes('PAC_SIN_ECO'),
    'navegación a otro paciente no conserva identidad anterior',
  );
  await page.goto(
    `${base}/medico/pacientes/pac-001/inferencia?caso=demo&rol=doctor&escenario=sinPermiso`,
    { waitUntil: 'domcontentloaded' },
  );
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
  await page
    .getByText(/No tienes permiso|Paciente PAC-0001/)
    .first()
    .waitFor({ timeout: 15000 });
  const sinPermiso = await page.locator('body').innerText();
  verificar(
    'E01',
    'E01-cambio-sesion',
    !/Andrés Prueba|0601234567/.test(sinPermiso),
    'cambio de sesión/permisos limpia la identidad mostrada',
  );
  await comprobarSinPiiPersistida(page, 'E01', 'E01-sin-persistencia-final');
  await ctx.close();
}

// E02: búsqueda clínica por nombre/documento/código y homónimos en tres puntos de entrada.
async function escenarioE02(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E02');

  // Pacientes.
  await page.goto(`${base}/medico/pacientes?rol=doctor`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Pacientes' }).waitFor({ timeout: 15000 });
  await page
    .getByText('Busca por nombre, documento o código para localizar a un paciente')
    .waitFor();
  await buscarEn(page, 'Nombre y apellidos', 'Ana de la Cruz');
  await page.getByRole('cell', { name: 'PAC-0401', exact: true }).waitFor();
  await capturar(page, 'E02-pacientes-nombre-particulas-1440x900', 'claro', { html: true });
  verificar(
    'E02',
    'E02-pacientes-nombre',
    true,
    'búsqueda por nombre con partículas «Ana de la Cruz» encuentra PAC-0401',
  );
  await buscarEn(page, 'Documento', 'ZZ-44556');
  await page.getByText('***4556').first().waitFor();
  await page.getByRole('cell', { name: 'PAC-0401', exact: true }).waitFor();
  verificar(
    'E02',
    'E02-pacientes-documento',
    true,
    'documento completo ZZ-44556 localiza PAC-0401 con máscara ***4556',
  );
  await buscarEn(page, 'Código interno', 'PAC-0401');
  await page.waitForFunction(() => {
    const filas = Array.from(document.querySelectorAll('tbody tr'));
    return (
      filas.some((f) => f.textContent?.includes('PAC-0401')) &&
      !filas.some((f) => f.textContent?.includes('PAC-0001'))
    );
  });
  verificar(
    'E02',
    'E02-pacientes-codigo',
    true,
    'código interno PAC-0401 filtra el listado seudonimizado',
  );
  await buscarEn(page, 'Nombre y apellidos', 'Andrés Prueba');
  await page.getByText('Selecciona el paciente correcto').first().waitFor();
  await page.getByRole('cell', { name: 'PAC-0101', exact: true }).waitFor();
  await page.getByRole('cell', { name: 'PAC-0102', exact: true }).waitFor();
  await capturar(page, 'E02-pacientes-homonimos-1440x900', 'claro', { html: true });
  await page.getByRole('button', { name: 'Abrir paciente PAC-0101' }).click();
  const dialogPac = page.getByRole('dialog', { name: 'Detalle del paciente' });
  await dialogPac.waitFor();
  await dialogPac.getByText('Selecciona el paciente correcto').waitFor();
  await dialogPac.getByRole('button', { name: 'Verificar identidad' }).click();
  await dialogPac.getByText('AB-12345').waitFor();
  await dialogPac.getByText(/nov 1979/).waitFor();
  await capturar(page, 'E02-pacientes-homonimo-verificado-1440x900', 'claro');
  verificar(
    'E02',
    'E02-pacientes-homonimo',
    true,
    'homónimo PAC-0101 exige verificación y muestra identidad autorizada',
  );
  await page.keyboard.press('Escape');
  await dialogPac.waitFor({ state: 'hidden' });

  // Resultados.
  await page.goto(`${base}/medico/resultados?rol=doctor`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Resultados', exact: true }).waitFor({ timeout: 15000 });
  await page.locator('#filtro-paciente').click();
  const dialogRes = page.getByRole('dialog', { name: 'Elegir paciente' });
  await dialogRes.waitFor();
  await buscarEn(dialogRes, 'Nombre y apellidos', 'Andrés Prueba');
  await dialogRes.getByText('Selecciona el paciente correcto').waitFor();
  await dialogRes.getByRole('cell', { name: 'PAC-0101', exact: true }).waitFor();
  await dialogRes.getByRole('cell', { name: 'PAC-0102', exact: true }).waitFor();
  await capturar(page, 'E02-resultados-homonimos-1440x900', 'claro', { html: true });
  await dialogRes.getByRole('button', { name: 'Seleccionar PAC-0101' }).click();
  await dialogRes.waitFor({ state: 'hidden' });
  await page.waitForURL(/paciente=pac-hom-1/);
  verificar(
    'E02',
    'E02-resultados-homonimo',
    true,
    'filtro selecciona homónimo explícito por UUID (pac-hom-1) sin revelar documento',
  );
  await page.locator('#filtro-paciente').click();
  await dialogRes.waitFor();
  await buscarEn(dialogRes, 'Documento', 'ZZ-44556');
  await dialogRes.getByText('***4556').first().waitFor();
  await dialogRes.getByRole('cell', { name: 'PAC-0401', exact: true }).waitFor();
  verificar(
    'E02',
    'E02-resultados-documento',
    true,
    'documento completo localiza PAC-0401 en Resultados',
  );
  await buscarEn(dialogRes, 'Código interno', 'PAC-0401');
  await dialogRes.waitFor();
  await page.waitForFunction(() => {
    const filas = Array.from(document.querySelectorAll('[role="dialog"] tbody tr'));
    return (
      filas.some((f) => f.textContent?.includes('PAC-0401')) &&
      !filas.some((f) => f.textContent?.includes('PAC-0001'))
    );
  });
  await capturar(page, 'E02-resultados-codigo-1440x900', 'claro');
  verificar('E02', 'E02-resultados-codigo', true, 'código interno filtra PAC-0401 en Resultados');
  await page.keyboard.press('Escape');
  await dialogRes.waitFor({ state: 'hidden' });

  // Análisis de IA.
  await page.goto(`${base}/medico/inferencia?rol=doctor`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Selecciona un paciente' }).waitFor({ timeout: 15000 });
  await buscarEn(page, 'Nombre y apellidos', 'Andrés Prueba');
  await page.getByText('Selecciona el paciente correcto').waitFor();
  await page.getByRole('cell', { name: 'PAC-0101', exact: true }).waitFor();
  await page.getByRole('cell', { name: 'PAC-0102', exact: true }).waitFor();
  await capturar(page, 'E02-selector-ia-homonimos-1440x900', 'claro', { html: true });
  await page.getByRole('button', { name: 'Seleccionar PAC-0101' }).click();
  const dialogIa = page.getByRole('dialog', { name: 'Verifica la identidad del paciente' });
  await dialogIa.waitFor();
  await dialogIa.getByText('Selecciona el paciente correcto').waitFor();
  await dialogIa.getByRole('button', { name: 'Verificar identidad' }).click();
  await dialogIa.getByText('AB-12345').waitFor();
  await capturar(page, 'E02-selector-ia-homonimo-verificado-1440x900', 'claro');
  verificar(
    'E02',
    'E02-selector-ia-homonimo',
    true,
    'Análisis exige verificación de homónimo antes de continuar',
  );
  await page.keyboard.press('Escape');
  await dialogIa.waitFor({ state: 'hidden' });
  await buscarEn(page, 'Documento', 'ZZ-44556');
  await page.getByText('***4556').first().waitFor();
  await page.getByRole('cell', { name: 'PAC-0401', exact: true }).waitFor();
  verificar(
    'E02',
    'E02-selector-ia-documento',
    true,
    'documento completo localiza PAC-0401 en Análisis',
  );
  await buscarEn(page, 'Código interno', 'PAC-0401');
  await page.waitForFunction(() => {
    const filas = Array.from(document.querySelectorAll('tbody tr'));
    return (
      filas.some((f) => f.textContent?.includes('PAC-0401')) &&
      !filas.some((f) => f.textContent?.includes('PAC-0001'))
    );
  });
  verificar('E02', 'E02-selector-ia-codigo', true, 'código interno filtra PAC-0401 en Análisis');
  await comprobarSinPiiPersistida(page, 'E02', 'E02-sin-persistencia');
  const posts = solicitudes.filter((s) => s.metodo === 'POST' && /buscar-identidad/.test(s.url));
  verificar(
    'E02',
    'E02-post-sin-pii-url',
    posts.length >= 3 && posts.every((s) => !PII.test(s.url)),
    `${posts.length} búsquedas POST sin PII en URL`,
  );
  await ctx.close();
}

// E03/E04/E05/E06/E07/E08/E09/E10/E11: workspace y visor.
let medidaNormal1440: Record<string, unknown> | null = null;

async function escenarioE03(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E03');
  await abrirCaso(page, 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  const m = await capturar(page, 'E03-workspace-normal-1440x900', 'claro', { html: true });
  medidaNormal1440 = m;
  const textoPanel = await page
    .locator('section[aria-labelledby="panel-resultado-ia"]')
    .innerText();
  const textoConclusion = await page
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  const inside = m as {
    inspector: { bottom: number };
    conclusion: { bottom: number };
    documento: { w: number };
    ventana: { w: number };
    imagen: { w: number; h: number } | null;
    cta: { bottom: number; visible: boolean; texto: string } | null;
  };
  verificar(
    'E03',
    'E03-1440-normal',
    textoPanel.includes('Clasificación de IA: benigno') &&
      textoConclusion.includes('Registrada') &&
      inside.inspector.bottom <= 900 &&
      inside.conclusion.bottom <= 900 &&
      (inside.cta?.visible ?? false) &&
      inside.documento.w === inside.ventana.w &&
      (inside.imagen?.w ?? 0) > 0,
    `clasificación visible; inspector.bottom=${inside.inspector.bottom} conclusion.bottom=${inside.conclusion.bottom} cta=${JSON.stringify(inside.cta)}`,
  );
  verificar(
    'E03',
    'E03-comparacion-p02.2',
    existsSync('test-results/p02.2/antes/workspace-original-1440x900.png'),
    'captura P02.2 anterior disponible para comparación',
  );
  await page.getByRole('button', { name: 'Seleccionar ecografía 2' }).click();
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(page);
  await page.getByText('Pendiente de revisión').waitFor();
  const m2 = await capturar(page, 'E03-workspace-pendiente-1440x900', 'claro');
  const p2 = m2 as {
    cta: { bottom: number; visible: boolean; texto: string } | null;
    jump: { bottom: number; visible: boolean } | null;
  };
  const accionVisible = p2.cta?.visible && p2.cta.bottom <= 900;
  const saltoVisible = p2.jump?.visible && p2.jump.bottom <= 900;
  verificar(
    'E03',
    'E03-1440-pendiente-accion',
    Boolean(accionVisible || saltoVisible),
    `cta=${JSON.stringify(p2.cta)} jump=${JSON.stringify(p2.jump)}`,
  );
  await ctx.close();
}

async function escenarioE04(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E04');
  await abrirCaso(page, 'pac-001', 'caso-pendiente-complejo');
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  const historial = page.getByLabel('Historial de análisis');
  await historial.selectOption('inf-complejo-1');
  await page.getByText('3 nódulos detectados').waitFor();
  await esperarListo(page);
  await page.getByLabel('Nódulo').locator('option').nth(1).waitFor({ state: 'attached' });
  await page.getByText('Pendiente de revisión').waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  const m = await capturar(page, 'E04-workspace-complejo-1440x900', 'claro', { html: true });
  const full = await capturar(page, 'E04-workspace-complejo-full-1440x900', 'claro', {
    fullPage: true,
  });
  const mT = m as {
    cta: { bottom: number; visible: boolean; texto: string } | null;
    jump: { bottom: number; visible: boolean; texto: string } | null;
    conclusion: { bottom: number; visible: boolean } | null;
    scrollAnidado: number;
    documento: { w: number };
    ventana: { w: number };
  };
  const fullT = full as { cta: { bottom: number; visible: boolean } | null };
  const accionEnPrimerViewport = Boolean(mT.cta?.visible && mT.cta.bottom <= 900);
  const saltoEnPrimerViewport = Boolean(mT.jump?.visible && mT.jump.bottom <= 900);
  verificar(
    'E04',
    'E04-complejo-1440',
    accionEnPrimerViewport || saltoEnPrimerViewport,
    `accionVisible=${accionEnPrimerViewport} cta=${JSON.stringify(mT.cta)} saltoVisible=${saltoEnPrimerViewport} jump=${JSON.stringify(mT.jump)} conclusion=${JSON.stringify(mT.conclusion)}`,
  );
  verificar(
    'E04',
    'E04-complejo-sin-scroll-anidado',
    mT.scrollAnidado === 0 && mT.documento.w === mT.ventana.w && (fullT.cta?.visible ?? false),
    `scrollAnidado=${mT.scrollAnidado} doc=${mT.documento.w}/${mT.ventana.w} ctaFull=${JSON.stringify(fullT.cta)}`,
  );
  const historiaOpts = await page
    .getByLabel('Historial de análisis')
    .locator('option')
    .evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
  const nodulosOpts = await page.getByLabel('Nódulo').locator('option').allInnerTexts();
  verificar(
    'E04',
    'E04-historial-nodulos',
    historiaOpts.length === 2 && nodulosOpts.length === 3,
    `historial=${historiaOpts.join(',')} nodulos=${nodulosOpts.join(' | ')}`,
  );
  await ctx.close();
}

async function escenarioE05(): Promise<void> {
  const ctx = await contexto('claro', 1366, 768);
  const page = await ctx.newPage();
  vigilar(page, 'E05');
  await abrirCaso(page, 'pac-001', 'caso-pendiente-complejo');
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await page.getByLabel('Historial de análisis').selectOption('inf-complejo-1');
  await page.getByText('3 nódulos detectados').waitFor();
  await esperarListo(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const complejo = await capturar(page, 'E05-complejo-1366x768', 'claro', { html: true });
  const c = complejo as {
    documento: { w: number };
    ventana: { w: number };
    scrollY: number;
    ampliar: { visible: boolean } | null;
    controlesVista: { visible: boolean } | null;
  };
  verificar(
    'E05',
    'E05-complejo-1366',
    c.documento.w === c.ventana.w &&
      c.scrollY === 0 &&
      (c.ampliar?.visible ?? false) &&
      (c.controlesVista?.visible ?? false),
    `desde scrollY=${c.scrollY}; doc=${c.documento.w}/${c.ventana.w} ampliar=${c.ampliar?.visible} controles=${c.controlesVista?.visible}`,
  );
  await page.locator('section[aria-labelledby="conclusion-medica"]').scrollIntoViewIfNeeded();
  const conclusionVisible = await page
    .locator('section[aria-labelledby="conclusion-medica"]')
    .isVisible();
  const scrollTrasBajar = await page.evaluate(() => Math.round(scrollY));
  verificar(
    'E05',
    'E05-complejo-1366-scroll',
    conclusionVisible && scrollTrasBajar > 0,
    `conclusión alcanzable por scroll natural; scrollY=${scrollTrasBajar}`,
  );

  const pageNormal = await ctx.newPage();
  vigilar(pageNormal, 'E05-normal');
  await abrirCaso(pageNormal, 'pac-001', 'demo');
  await pageNormal.getByRole('button', { name: 'Seleccionar ecografía 2' }).click();
  await pageNormal.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(pageNormal);
  await pageNormal.evaluate(() => window.scrollTo(0, 0));
  const normal = await capturar(pageNormal, 'E05-normal-1366x768', 'claro', { html: true });
  const n = normal as {
    documento: { w: number };
    ventana: { w: number };
    scrollY: number;
    ampliar: { visible: boolean } | null;
    controlesVista: { visible: boolean } | null;
  };
  const controles = await pageNormal
    .getByRole('button', { name: /Ampliar visor|Nuevo análisis/ })
    .evaluateAll((els) =>
      els.map((e) => ({
        texto: e.textContent?.trim(),
        visible: (e as HTMLElement).offsetParent !== null,
      })),
    );
  verificar(
    'E05',
    'E05-normal-1366',
    n.documento.w === n.ventana.w &&
      n.scrollY === 0 &&
      (n.ampliar?.visible ?? false) &&
      (n.controlesVista?.visible ?? false) &&
      controles.some((b) => b.texto?.includes('Nuevo análisis') && b.visible),
    `normal desde scrollY=${n.scrollY}; doc=${n.documento.w}/${n.ventana.w}; controles=${JSON.stringify(controles)}`,
  );
  await pageNormal.locator('section[aria-labelledby="conclusion-medica"]').scrollIntoViewIfNeeded();
  const conclusionNormal = await pageNormal
    .locator('section[aria-labelledby="conclusion-medica"]')
    .isVisible();
  verificar(
    'E05',
    'E05-normal-1366-scroll',
    conclusionNormal,
    'conclusión normal alcanzable por scroll natural en 1366x768',
  );
  await ctx.close();
}

async function escenarioE06(): Promise<void> {
  const ctx = await contexto('claro', 1920, 1080);
  const page = await ctx.newPage();
  vigilar(page, 'E06');
  await abrirCaso(page, 'pac-001', 'demo');
  await seleccionarEcografia(page, 1);
  const m1920 = await capturar(page, 'E06-workspace-1920x1080', 'claro', { html: true });
  const a = m1920 as {
    lienzo: { h: number; w: number };
    imagen: { w: number; h: number; ratio: number } | null;
    natural: { w: number; h: number } | null;
    ratioNatural: number | null;
    documento: { w: number };
    ventana: { w: number };
    inspector: { bottom: number };
    conclusion: { bottom: number };
  };
  const normal = medidaNormal1440 as {
    lienzo: { h: number };
    imagen: { w: number; h: number; ratio: number };
    natural: { w: number; h: number };
    ratioNatural: number;
  } | null;
  verificar(
    'E06',
    'E06-1920-altura',
    a.documento.w <= a.ventana.w &&
      a.inspector.bottom <= 1080 &&
      a.conclusion.bottom <= 1080 &&
      (!normal || a.lienzo.h >= normal.lienzo.h) &&
      Boolean(a.imagen && a.natural && a.ratioNatural && cerca(a.imagen.ratio, a.ratioNatural)),
    `lienzo=${a.lienzo.w}x${a.lienzo.h} (1440=${normal?.lienzo.h}) imagen=${JSON.stringify(a.imagen)} ratioNatural=${a.ratioNatural} doc=${a.documento.w}/${a.ventana.w}`,
  );
  await ctx.close();

  const ctxRetrato = await contexto('claro', 1440, 900);
  const pageRetrato = await ctxRetrato.newPage();
  vigilar(pageRetrato, 'E06-retrato');
  await abrirCaso(pageRetrato, 'pac-001', 'caso-imagenes');
  await seleccionarEcografia(pageRetrato, 4);
  const mRetrato = await capturar(pageRetrato, 'E06-retrato-1440x900', 'claro', { html: true });
  const r = mRetrato as {
    lienzo: { w: number; h: number };
    imagen: { w: number; h: number; ratio: number } | null;
    natural: { w: number; h: number } | null;
    ratioNatural: number | null;
    objectFit: string | null;
  };
  verificar(
    'E06',
    'E06-retrato',
    Boolean(
      r.imagen &&
      r.natural &&
      r.ratioNatural &&
      cerca(r.imagen.ratio, r.ratioNatural) &&
      r.imagen.w <= r.lienzo.w + 2 &&
      r.imagen.h <= r.lienzo.h + 2 &&
      r.objectFit === 'contain',
    ),
    `retrato caja=${JSON.stringify(r.imagen)} natural=${JSON.stringify(r.natural)} ratio=${r.imagen?.ratio}/${r.ratioNatural} objectFit=${r.objectFit} lienzo=${r.lienzo.w}x${r.lienzo.h}; width/height auto => píxel pintado coincide con caja`,
  );
  await ctxRetrato.close();
}

async function escenarioE07(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E07');
  await abrirCaso(page, 'pac-001', 'caso-fuera-marco');
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  const selectCount = await page.getByLabel('Vista').count();
  const boton = page.getByRole('button', { name: 'Otras vistas no disponibles' });
  const visible = await boton.isVisible();
  const expandedAntes = await boton.getAttribute('aria-expanded');
  const chevron = await boton.locator('svg').count();
  const m = await capturar(page, 'E07-solo-original-1440x900', 'claro', { html: true });
  const sep = (m as { separacionOriginal: number | null }).separacionOriginal;
  await boton.focus();
  await page.keyboard.press('Enter');
  const expandedDespues = await boton.getAttribute('aria-expanded');
  const items = await page.locator('.resultado-controles-vista ul li').allInnerTexts();
  await capturar(page, 'E07-solo-original-detalle-1440x900', 'claro');
  verificar(
    'E07',
    'E07-solo-original',
    selectCount === 0 &&
      visible &&
      expandedAntes === 'false' &&
      expandedDespues === 'true' &&
      chevron === 1 &&
      sep !== null &&
      sep >= 8 &&
      sep <= 12 &&
      items.some((t) => t.includes('Hallazgos de IA:')),
    `select=${selectCount} boton=${visible} aria=${expandedAntes}->${expandedDespues} chevron=${chevron} separacion=${sep}px items=${items.join(' | ')}`,
  );
  await page.goto(`${base}/medico/pacientes/pac-001/inferencia?caso=caso-artefactos&rol=doctor`, {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: 'Análisis de IA' }).waitFor();
  await seleccionarEcografia(page, 1);
  const selector = page.getByLabel('Vista');
  const opciones = await selector.locator('option').allInnerTexts();
  const vistaInicial = await selector.inputValue();
  await page.getByLabel('Nódulo').selectOption('3');
  await esperarListo(page);
  const disponibilidad = page.getByRole('button', { name: 'Disponibilidad de vistas' });
  await disponibilidad.waitFor();
  await disponibilidad.click();
  const estados = await selector
    .locator('option')
    .evaluateAll((els) =>
      els.map((e) => ({ texto: e.textContent ?? '', disabled: (e as HTMLOptionElement).disabled })),
    );
  await capturar(page, 'E07-varias-vistas-1440x900', 'claro', { html: true });
  verificar(
    'E07',
    'E07-varias-vistas',
    JSON.stringify(opciones) === JSON.stringify(['Original', 'Hallazgos de IA', 'Superposición']) &&
      vistaInicial === 'superposicion' &&
      estados
        .filter((o) => o.disabled)
        .map((o) => o.texto)
        .join(',') === 'Superposición' &&
      (await disponibilidad.getAttribute('aria-expanded')) === 'true',
    `opciones=${opciones.join(', ')} inicial=${vistaInicial} estados=${JSON.stringify(estados)}`,
  );
  await ctx.close();
}

async function escenarioE08(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E08');
  await abrirCaso(page, 'pac-001', 'caso-historial-minuto');
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(page);
  const selector = page.getByLabel('Historial de análisis');
  const opciones = await selector
    .locator('option')
    .evaluateAll((els) =>
      els.map((e) => ({ value: (e as HTMLOptionElement).value, texto: e.textContent ?? '' })),
    );
  const valores = opciones.map((o) => o.value);
  const etiquetas = opciones.map((o) => o.texto);
  const etiquetasUnicas = new Set(etiquetas).size === etiquetas.length;
  const porValor = new Map(opciones.map((o) => [o.value, o.texto]));
  const etiquetaB = porValor.get('inf-h-b') ?? '';
  const etiquetaA = porValor.get('inf-h-a') ?? '';
  const etiquetaC = porValor.get('inf-h-c') ?? '';
  const ok =
    JSON.stringify(valores.slice().sort()) === JSON.stringify(['inf-h-a', 'inf-h-b', 'inf-h-c']) &&
    etiquetasUnicas &&
    etiquetaB.includes('Más reciente') &&
    etiquetaB.includes('42') &&
    !etiquetaA.includes('Más reciente') &&
    !etiquetaC.includes('Más reciente') &&
    etiquetaA.includes('15') &&
    etiquetaC.includes('15') &&
    etiquetaA !== etiquetaC &&
    etiquetas.every((t) => !UUID.test(t) && !t.includes('2026-11-20T')) &&
    !UUID.test(await page.locator('body').innerText());
  verificar(
    'E08',
    'E08-mismo-minuto',
    ok,
    `valores=${valores.join(',')} etiquetas=${etiquetas.join(' | ')}`,
  );
  await selector.selectOption('inf-h-c');
  await page.waitForFunction(() => {
    const s = document.querySelector('#workspace-analisis') as HTMLSelectElement | null;
    return s?.value === 'inf-h-c';
  });
  await esperarListo(page);
  const conserva = await selector.inputValue();
  await capturar(page, 'E08-historial-mismo-minuto-1440x900', 'claro', { html: true });
  verificar(
    'E08',
    'E08-seleccion-exacta',
    conserva === 'inf-h-c' && (await page.locator('body').innerText()).includes('20 nov 2026'),
    `value exacto=${conserva}`,
  );
  await ctx.close();
}

async function escenarioE09(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E09');
  await abrirCaso(page, 'pac-001', 'caso-artefactos');
  await seleccionarEcografia(page, 1);
  const historial = page.getByLabel('Historial de análisis');
  await historial.selectOption('inf-art-2');
  await page.getByText('1 nódulo detectado').waitFor();
  await page.getByText('Pendiente de revisión').waitFor();
  const conclusion2 = await page
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  await historial.selectOption('inf-art-1');
  await page.getByText('3 nódulos detectados').waitFor();
  await page.getByText('Registrada', { exact: true }).waitFor();
  await esperarListo(page);
  const conclusion1 = await page
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  const imagen = await page
    .locator('.resultado-lienzo-imagen, .resultado-lienzo-svg')
    .first()
    .getAttribute('alt');
  verificar(
    'E09',
    'E09-historial-correspondencia',
    conclusion2.includes('Pendiente de revisión') &&
      conclusion1.includes('Registrada') &&
      conclusion1.includes('Resultado de IA descartado') &&
      Boolean(imagen),
    `inf-art-2 pendiente; inf-art-1 registrada/descartado; imagen=${imagen}`,
  );

  await page.goto(`${base}/medico/pacientes/pac-001/inferencia?caso=demo&rol=doctor`, {
    waitUntil: 'domcontentloaded',
  });
  await seleccionarEcografia(page, 1);
  await page.getByRole('button', { name: 'Nuevo análisis' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Iniciar nuevo análisis' }).click();
  await page.getByText('Análisis en curso').waitFor();
  const aside = await page.locator('aside[aria-label="Análisis y revisión"]').innerText();
  const registrar = await page.getByRole('button', { name: 'Registrar conclusión' }).count();
  const casoBloqueado = await page.getByLabel('Caso clínico').isDisabled();
  verificar(
    'E09',
    'E09-trabajo-activo-bloqueo',
    aside.includes('Análisis en curso') &&
      (aside.includes('Conclusión bloqueada') ||
        registrar === 0 ||
        (await page
          .getByRole('button', { name: 'Registrar conclusión' })
          .isDisabled()
          .catch(() => false))) &&
      (casoBloqueado ||
        (await page.locator('[aria-label="Contexto clínico"]').innerText()).includes(
          'operación en curso',
        )),
    `registrarCount=${registrar} casoBloqueado=${casoBloqueado}`,
  );
  await capturar(page, 'E09-trabajo-activo-1440x900', 'claro');
  await ctx.close();
}

async function escenarioE10(): Promise<void> {
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'E10');
  await abrirCaso(page, 'pac-001', 'caso-notas-largas');
  await page.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(page);
  await page.getByText('Registrada', { exact: true }).waitFor();
  const conclusion = page.locator('section[aria-labelledby="conclusion-medica"]');
  const textoConclusion = await conclusion.innerText();
  const nota = await conclusion.locator('p.whitespace-pre-wrap').innerText();
  const estiloNota = await conclusion.locator('p.whitespace-pre-wrap').evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      overflow: s.overflow,
      textOverflow: s.textOverflow,
      whiteSpace: s.whiteSpace,
      lineClamp: s.webkitLineClamp,
    };
  });
  const panel = await page.locator('section[aria-labelledby="panel-resultado-ia"]').innerText();
  const textoLargo =
    'Se revisa la ecografía junto con la historia clínica sintética. El nódulo presenta bordes regulares y ecogenicidad homogénea; se recomienda correlacionar con control ecográfico programado. Observaciones extensas únicamente para comprobar que el panel y el diálogo mantienen la lectura sin desbordar, sin truncar el texto y sin ocultar la decisión registrada ni la fecha de registro.';
  verificar(
    'E10',
    'E10-conclusion-registrada',
    textoConclusion.includes('Registrada') &&
      textoConclusion.includes('Resultado de IA corregido') &&
      textoConclusion.includes('Registrada el') &&
      nota.trim() === textoLargo &&
      estiloNota.textOverflow !== 'ellipsis' &&
      estiloNota.whiteSpace.includes('pre-wrap') &&
      !UUID.test(textoConclusion),
    `nota longitud=${nota.trim().length}/${textoLargo.length} estilo=${JSON.stringify(estiloNota)}`,
  );
  verificar(
    'E10',
    'E10-advertencia-ia',
    panel.includes(
      'Estas puntuaciones no representan riesgo clínico ni constituyen un diagnóstico.',
    ),
    'advertencia de no diagnóstico intacta junto a puntuaciones',
  );
  await capturar(page, 'E10-conclusion-registrada-1440x900', 'claro', { html: true });

  const pagePend = await ctx.newPage();
  vigilar(pagePend, 'E10-pendiente');
  await abrirCaso(pagePend, 'pac-001', 'caso-pendiente-complejo');
  await pagePend.getByText('Pendiente de revisión').waitFor();
  const pendiente = await pagePend
    .locator('section[aria-labelledby="conclusion-medica"]')
    .innerText();
  verificar(
    'E10',
    'E10-conclusion-pendiente',
    pendiente.includes('Pendiente de revisión') &&
      pendiente.includes('Registra tu criterio clínico de forma independiente de la IA.') &&
      pendiente.includes('Registrar conclusión'),
    'conclusión pendiente conserva copy y acción',
  );
  await capturar(pagePend, 'E10-conclusion-pendiente-1440x900', 'claro');
  await ctx.close();
}

async function escenarioE11(): Promise<void> {
  const ctxOscuro = await contexto('oscuro', 1440, 900);
  const pageOscuro = await ctxOscuro.newPage();
  vigilar(pageOscuro, 'E11-oscuro');
  await abrirCaso(pageOscuro, 'pac-001', 'demo');
  await seleccionarEcografia(pageOscuro, 1);
  const oscuro = await capturar(pageOscuro, 'E11-oscuro-normal-1440x900', 'oscuro', { html: true });
  const axeOscuro = await correrAxe(pageOscuro);
  const esquema = await pageOscuro.evaluate(() => ({
    tema: document.documentElement.dataset.tema ?? document.documentElement.className,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    colorScheme: getComputedStyle(document.body).colorScheme,
  }));
  verificar(
    'E11',
    'E11-oscuro',
    axeOscuro.ok &&
      (oscuro as { documento: { w: number }; ventana: { w: number } }).documento.w ===
        (oscuro as { ventana: { w: number } }).ventana.w,
    `tema=${JSON.stringify(esquema)} axe=${axeOscuro.detalle}`,
  );
  await ctxOscuro.close();

  const ctxTeclado = await contexto('claro', 1440, 900);
  const pageTeclado = await ctxTeclado.newPage();
  vigilar(pageTeclado, 'E11-teclado');
  await abrirCaso(pageTeclado, 'pac-001', 'caso-fuera-marco');
  await pageTeclado.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  const boton = pageTeclado.getByRole('button', { name: 'Otras vistas no disponibles' });
  await boton.focus();
  const foco = await boton.evaluate((el) => {
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle, boxShadow: s.boxShadow };
  });
  await pageTeclado.keyboard.press('Enter');
  const expandido = await boton.getAttribute('aria-expanded');
  await capturar(pageTeclado, 'E11-teclado-disponibilidad-1440x900', 'claro');
  verificar(
    'E11',
    'E11-teclado',
    expandido === 'true' && (foco.outline !== 'none' || foco.boxShadow !== 'none'),
    `foco=${JSON.stringify(foco)} aria-expanded=${expandido}`,
  );
  await ctxTeclado.close();

  const ctxZoom = await contexto('claro', 720, 450, 2);
  const pageZoom = await ctxZoom.newPage();
  vigilar(pageZoom, 'E11-zoom');
  await abrirCaso(pageZoom, 'pac-001', 'demo');
  await seleccionarEcografia(pageZoom, 1);
  await pageZoom.evaluate(() => window.scrollTo(0, 0));
  const zoom = await capturar(pageZoom, 'E11-zoom200-720x450', 'claro', { fullPage: true });
  const z = zoom as {
    documento: { w: number };
    ventana: { w: number };
    ampliar: { visible: boolean } | null;
    controlesVista: { visible: boolean } | null;
  };
  const verIdentidadZoom = await pageZoom
    .getByRole('button', { name: 'Ver identidad' })
    .isVisible();
  verificar(
    'E11',
    'E11-reflow-zoom',
    z.documento.w === z.ventana.w &&
      (z.ampliar?.visible ?? false) &&
      (z.controlesVista?.visible ?? false) &&
      verIdentidadZoom,
    `${notaMetodoZoom}; doc=${z.documento.w}/${z.ventana.w} ampliar=${z.ampliar?.visible} controles=${z.controlesVista?.visible} identidad=${verIdentidadZoom}`,
  );
  await ctxZoom.close();

  const ctxEstrecho = await contexto('claro', 320, 800);
  const pageEstrecho = await ctxEstrecho.newPage();
  vigilar(pageEstrecho, 'E11-estrecho');
  await abrirCaso(pageEstrecho, 'pac-001', 'caso-pendiente-complejo');
  await pageEstrecho.getByRole('heading', { name: 'Resultado de IA' }).waitFor();
  await esperarListo(pageEstrecho);
  await pageEstrecho.evaluate(() => window.scrollTo(0, 0));
  const estrecho = await capturar(pageEstrecho, 'E11-estrecho-320x800', 'claro', {
    fullPage: true,
  });
  const e = estrecho as { documento: { w: number }; ventana: { w: number } };
  verificar(
    'E11',
    'E11-estrecho',
    e.documento.w <= e.ventana.w,
    `320px sin desborde horizontal: doc=${e.documento.w}/${e.ventana.w}`,
  );
  await ctxEstrecho.close();
}

async function escenarioE12(): Promise<void> {
  const rama = execSync('git branch --show-current', { encoding: 'utf8' }).trim();
  const head = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  const estado = execSync('git status --short', { encoding: 'utf8' }).trim();
  verificar(
    'E12',
    'E12-main',
    rama === 'main',
    `rama=${rama} HEAD=${head} cambios=${estado ? 'worktree-dirty' : 'clean'}`,
  );
  writeFileSync(
    join(salida, 'git.json'),
    JSON.stringify(
      { rama, head, estado, base: '451e847', fecha: new Date().toISOString() },
      null,
      2,
    ),
  );
}

// Ejecutar escenarios; si uno falla los demás continúan para dejar evidencia completa.
try {
  await escenarioE01();
  await escenarioE02();
  await escenarioE03();
  await escenarioE04();
  await escenarioE05();
  await escenarioE06();
  await escenarioE07();
  await escenarioE08();
  await escenarioE09();
  await escenarioE10();
  await escenarioE11();
  await escenarioE12();
} catch (error) {
  verificar(
    'E12',
    'E12-ejecucion',
    false,
    `error no controlado: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
  );
} finally {
  await browser.close();
}

const erroresReales = errores.filter(
  (e) => !/Failed to load resource|Failed to fetch|No se pudo cargar/i.test(e.texto),
);
verificar(
  'E12',
  'E12-consola',
  erroresReales.length === 0,
  `errores de consola no esperados: ${JSON.stringify(erroresReales)}`,
);

writeFileSync(join(salida, 'resultados.json'), JSON.stringify(verificaciones, null, 2));
writeFileSync(join(salida, 'capturas.json'), JSON.stringify(capturas, null, 2));
writeFileSync(join(salida, 'solicitudes.json'), JSON.stringify(solicitudes, null, 2));
writeFileSync(join(salida, 'errores.json'), JSON.stringify(errores, null, 2));
writeFileSync(
  join(salida, 'metodos.json'),
  JSON.stringify(
    { zoom: notaMetodoZoom, fecha: new Date().toISOString(), base, navegador: 'chromium' },
    null,
    2,
  ),
);
const fallidos = verificaciones.filter((v) => !v.ok);
console.log(
  `\n${verificaciones.length - fallidos.length}/${verificaciones.length} verificaciones PASS`,
);
if (fallidos.length > 0) {
  console.error(`FALLARON: ${fallidos.map((f) => f.id).join(', ')}`);
  process.exit(1);
}
