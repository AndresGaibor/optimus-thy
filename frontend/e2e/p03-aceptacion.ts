#!/usr/bin/env bun
// Aceptación P03: Vite loopback + MSW + Playwright.
// Uso: bun e2e/p03-aceptacion.ts --base http://127.0.0.1:6121 --salida test-results/p03/after

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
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
const salida = valor('--salida', 'test-results/p03/after');
const RELOJ = '2026-12-15T17:00:00Z';
const ZONA = 'America/Guayaquil';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PII = /Andrés Prueba|AB-12345|Andres Prueba|0601234567/;

mkdirSync(join(salida, 'screenshots'), { recursive: true });
mkdirSync(join(salida, 'html'), { recursive: true });
mkdirSync(join(salida, 'logs'), { recursive: true });

const verificaciones: Verificacion[] = [];
const capturas: Captura[] = [];
const errores: { escenario: string; texto: string }[] = [];
const solicitudes: { escenario: string; metodo: string; ruta: string; estado: number }[] = [];
const axeResultados: Array<{ escenario: string; violaciones: number; detalle: string[] }> = [];
const lineasLog: string[] = [];

async function abrirExportacionPaciente(page: Page) {
  await page.getByRole('button', { name: 'Acciones del caso' }).click();
  await page.getByRole('menuitem', { name: /Exportar datos del paciente/i }).click();
  const dialogo = page.getByRole('dialog', { name: 'Exportar datos del paciente' });
  await dialogo.waitFor();
  return dialogo;
}
const notaZoom =
  'viewport CSS 720x450 con deviceScaleFactor 2 equivale a reflow/zoom 200%; no es zoom nativo del navegador';

function log(linea: string): void {
  lineasLog.push(linea);
  console.log(linea);
}

function verificar(id: string, ok: boolean, detalle: string): void {
  verificaciones.push({ id, ok, detalle });
  log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detalle}`);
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
    if (m.type() !== 'error') return;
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
    const q = (s: string) => rect(document.querySelector(s));
    const cardImgs = Array.from(
      document.querySelectorAll<HTMLImageElement>('.visor-gallery-image'),
    ).map((img) => {
      const r = img.getBoundingClientRect();
      const s = getComputedStyle(img);
      const parent = img.closest('.visor-gallery-thumb');
      const parentStyle = parent ? getComputedStyle(parent) : null;
      return {
        w: Math.round(r.width),
        h: Math.round(r.height),
        naturalW: img.naturalWidth,
        naturalH: img.naturalHeight,
        objectFit: s.objectFit,
        background: s.backgroundColor,
        parentBackground: parentStyle?.backgroundColor ?? null,
      };
    });
    const focus = document.activeElement as HTMLElement | null;
    const dialogo = document.querySelector('[role="dialog"]');
    const tabs = Array.from(document.querySelectorAll('[role="tab"]')).map((el) => ({
      texto: el.textContent?.trim() ?? '',
      selected: el.getAttribute('aria-selected') === 'true',
    }));
    return {
      ventana: { w: innerWidth, h: innerHeight },
      documento: {
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      },
      scrollY: Math.round(scrollY),
      encabezado: q('h1'),
      tabs,
      cards: document.querySelectorAll('.visor-gallery-card').length,
      cardImgs,
      ficha: q('#ficha-antecedentes'),
      dialogo: rect(dialogo),
      focoEnDialogo: dialogo !== null && focus !== null && dialogo.contains(focus),
      focoTexto:
        focus?.getAttribute('aria-label') ?? focus?.textContent?.trim().slice(0, 80) ?? null,
      fechaMaxima: Array.from(
        document.querySelectorAll<HTMLInputElement>('input[type="date"]'),
      ).map((input) => input.max),
      urls: Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')),
      storage: {
        local: Object.keys(localStorage),
        session: Object.keys(sessionStorage),
      },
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
  const ventana = medidas.ventana as { w: number; h: number };
  capturas.push({
    archivo,
    ruta: page.url().replace(base, ''),
    viewport: `${ventana.w}x${ventana.h}`,
    tema,
    fullPage: opciones.fullPage ?? false,
    medidas,
  });
  if (opciones.html) {
    writeFileSync(join(salida, 'html', `${nombre}.html`), await page.content(), 'utf8');
  }
  return medidas;
}

async function axe(page: Page, escenario: string): Promise<void> {
  await page.addScriptTag({ path: rutaAxe });
  const resultado = await page.evaluate(async () => {
    const axeApi = (
      window as unknown as {
        axe: {
          run: (ctx: Document) => Promise<{
            violations: Array<{ id: string; impact: string | null; nodes: unknown[] }>;
          }>;
        };
      }
    ).axe;
    const r = await axeApi.run(document);
    return r.violations.map((v) => `${v.id} (${v.impact ?? 'sin impacto'}): ${v.nodes.length}`);
  });
  axeResultados.push({ escenario, violaciones: resultado.length, detalle: resultado });
  if (resultado.length > 0) log(`AXE ${escenario}: ${resultado.join(' | ')}`);
}

async function esperarCaso(
  page: Page,
  tab: 'ecografias' | 'ficha' | 'resultados' | 'consentimientos' | 'cronologia' = 'ecografias',
): Promise<void> {
  if (tab === 'ecografias') {
    await page.getByRole('heading', { name: 'Ecografías del caso' }).waitFor({ timeout: 15000 });
  } else if (tab === 'ficha') {
    await page.getByRole('heading', { name: 'Ficha clínica' }).waitFor({ timeout: 15000 });
  } else if (tab === 'resultados') {
    await page.getByText('Resultados del caso').first().waitFor({ timeout: 15000 });
  } else if (tab === 'consentimientos') {
    await page.getByRole('heading', { name: 'Consentimientos' }).waitFor({ timeout: 15000 });
  } else {
    await page.getByRole('heading', { name: 'Cronología' }).waitFor({ timeout: 15000 });
  }
  await page.waitForTimeout(350);
}

async function irCaso(page: Page, ruta: string, _tema: Tema): Promise<void> {
  void _tema;
  await page.goto(`${base}${ruta}${ruta.includes('?') ? '&' : '?'}rol=doctor`);
  await page.waitForTimeout(900);
}

// ---------------------------------------------------------------------------
// 1. Pacientes: búsqueda clínica, homónimos y creación idempotente
// ---------------------------------------------------------------------------
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'pacientes');
  await page.goto(`${base}/medico/pacientes?rol=doctor`);
  await page.getByText('PAC-0001').waitFor({ timeout: 15000 });
  await capturar(page, 'pacientes-listado--1440x900--claro', 'claro', { html: true });
  const ayuda = await page
    .getByText('Busca por nombre, documento o código para localizar a un paciente')
    .isVisible();
  verificar('P03-A08', ayuda, 'Indicación de búsqueda visible; listado inicial con códigos');

  const consulta = page.getByLabel('Buscar por nombre y apellidos');
  await consulta.fill('Andrés Prueba');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir paciente PAC-0101' }).waitFor();
  const urlBusqueda = page.url();
  const storageBusqueda = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }));
  verificar(
    'P03-A08',
    !PII.test(urlBusqueda) &&
      !PII.test(storageBusqueda.local) &&
      !PII.test(storageBusqueda.session),
    'La consulta de identidad no queda en URL ni almacenamiento del navegador',
  );

  await page.getByRole('button', { name: 'Abrir paciente PAC-0101' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Detalle del paciente' });
  await dialogo.waitFor();
  await dialogo
    .getByText('Selecciona el paciente correcto y verifica su identidad antes de abrir sus casos.')
    .waitFor();
  const sinCasosAntes =
    (await dialogo.getByRole('heading', { name: 'Casos clínicos' }).count()) === 0;
  await capturar(page, 'detalle-homonimo--1440x900--claro', 'claro');
  await dialogo.getByRole('button', { name: 'Verificar identidad' }).click();
  await dialogo.getByText('AB-12345').waitFor();
  const conCasosDespues = await dialogo
    .getByRole('heading', { name: 'Casos clínicos' })
    .isVisible();
  verificar(
    'P03-A03',
    sinCasosAntes && conCasosDespues && (await dialogo.getByText(/1979/).isVisible()),
    'Homónimo exige verificación autorizada antes de mostrar casos y documento',
  );
  await dialogo.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await page.getByRole('button', { name: 'Limpiar' }).click();
  await page.getByText('PAC-0003').waitFor();

  await page.getByRole('button', { name: 'Abrir ficha de PAC-0003' }).click();
  const detalle3 = page.getByRole('dialog', { name: 'Detalle del paciente' });
  await detalle3.getByText('Sin casos registrados').waitFor();
  await capturar(page, 'detalle-sin-casos--1440x900--claro', 'claro', { html: true });
  const creaPrimero = detalle3.getByRole('button', { name: 'Crear primer caso' });
  verificar(
    'P03-A01',
    await creaPrimero.isVisible(),
    'Paciente activo sin casos ofrece Crear primer caso',
  );
  await creaPrimero.click();
  await detalle3.getByText('Confirma el paciente').waitFor();
  await capturar(page, 'confirmar-nuevo-caso--1440x900--claro', 'claro');
  const postsAntes = solicitudes.filter(
    (s) =>
      s.escenario === 'pacientes' &&
      s.metodo === 'POST' &&
      s.ruta.endsWith('/pacientes/pac-003/casos'),
  ).length;
  const respuestaPost = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname.endsWith('/api/pacientes/pac-003/casos'),
  );
  const confirmar = detalle3.getByRole('button', { name: 'Confirmar y crear caso' });
  await Promise.allSettled([confirmar.click(), confirmar.click({ timeout: 1500 })]);
  const respuesta = await respuestaPost;
  const casoCreado = (await respuesta.json()) as { id: string; codigo: string };
  await page.waitForURL(new RegExp(`/medico/casos/${casoCreado.id}(\\?|$)`), { timeout: 15000 });
  await page.getByText('Caso creado').waitFor({ timeout: 15000 });
  await esperarCaso(page, 'ficha');
  const postsDespues = solicitudes.filter(
    (s) =>
      s.escenario === 'pacientes' &&
      s.metodo === 'POST' &&
      s.ruta.endsWith('/pacientes/pac-003/casos'),
  ).length;
  verificar(
    'P03-A04',
    postsDespues === postsAntes + 1,
    `Un solo POST de creación tras doble clic (${postsDespues - postsAntes})`,
  );
  verificar(
    'P03-A06',
    new URL(page.url()).pathname === `/medico/casos/${casoCreado.id}`,
    `Navega al ID exacto devuelto: ${casoCreado.id}`,
  );
  const textoCaso = await page.locator('body').innerText();
  verificar(
    'P03-A07',
    textoCaso.includes('Caso creado') && textoCaso.includes('Continuar a ficha clínica'),
    'La navegación y el aviso de creación se mantienen aunque falle la recarga posterior de la lista',
  );
  const encabezadoCreado = await medir(page);
  verificar(
    'P03-A09',
    !/Caso CASO-/i.test(textoCaso) &&
      textoCaso.includes('Caso clínico') &&
      (textoCaso.match(/Creado el/g) ?? []).length === 1,
    'Encabezado consolidado: título Caso clínico, paciente/caso en contexto y una sola fecha de creación',
  );
  const linksResumen = (encabezadoCreado.urls as string[]) ?? [];
  verificar(
    'P03-A11',
    (await page.getByRole('tab', { name: 'Documentos' }).count()) === 0 &&
      linksResumen.some((href) => href?.includes('?tab=ecografias')) &&
      linksResumen.some((href) => href?.includes('?tab=resultados')),
    'Conteos de ecografías y análisis enlazan a su pestaña; no hay contador o pestaña ficticia de Documentos',
  );
  await capturar(page, 'caso-creado--1440x900--claro', 'claro', { html: true });
  await ctx.close();
}

// ---------------------------------------------------------------------------
// 2. Caso demo: encabezado, ecografías, navegación segura, exportación y resultados
// ---------------------------------------------------------------------------
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'caso');
  await irCaso(page, '/medico/casos/demo', 'claro');
  await esperarCaso(page, 'ecografias');
  const medidas = await capturar(page, 'caso-ecografias--1440x900--claro', 'claro', {
    html: true,
    fullPage: true,
  });
  const texto = await page.locator('body').innerText();
  verificar(
    'P031-A01',
    texto.includes('Caso clínico') &&
      texto.includes('PAC-0001') &&
      texto.includes('CASO-0001') &&
      (await page.getByRole('button', { name: 'Ver identidad' }).isVisible()) &&
      (await page.getByRole('button', { name: 'Acciones del caso' }).isVisible()),
    'Encabezado compacto con identidad autorizada visible y acciones secundarias agrupadas',
  );
  await page.getByRole('button', { name: 'Ver identidad' }).click();
  const dialogoIdentidad = page.getByRole('dialog', { name: 'Identidad del paciente' });
  await dialogoIdentidad.waitFor();
  verificar(
    'P031-A02',
    (await dialogoIdentidad.getByText('PAC-0001').isVisible()) &&
      (await dialogoIdentidad.getByRole('button', { name: 'Cancelar' }).isVisible()),
    'Acceso autorizado a identidad abre el diálogo de contexto existente y puede cerrarse',
  );
  await dialogoIdentidad.getByRole('button', { name: 'Cancelar' }).click();
  await dialogoIdentidad.waitFor({ state: 'detached' });
  verificar(
    'P03-A09',
    !/Caso CASO-/i.test(texto) &&
      texto.includes('PAC-0001') &&
      texto.includes('CASO-0001') &&
      (texto.match(/Creado el/g) ?? []).length === 1,
    'Contexto y título sin «Caso CASO», fecha de creación única',
  );
  const cards = medidas.cards as number;
  const imgs = medidas.cardImgs as Array<Record<string, unknown>>;
  const contain = imgs.length > 0 && imgs.every((img) => img.objectFit === 'contain');
  const fondos = imgs.map((img) => img.background ?? img.parentBackground);
  const uniformes = fondos.length > 0 && new Set(fondos).size === 1;
  const estados = ['Resultado disponible', 'Pendiente de revisión', 'Sin analizar'];
  const estadosVisibles = estados.every((estado) => texto.includes(estado));
  verificar(
    'P03-C01',
    cards === 3 && contain && uniformes,
    `Tres tarjetas con miniatura contain y fondo uniforme (${JSON.stringify(imgs)})`,
  );
  verificar(
    'P03-C02',
    estadosVisibles && texto.includes('IA: benigno') && texto.includes('IA: maligno'),
    'Estados de ecografía diferenciados (resultado, pendiente, sin analizar)',
  );
  verificar(
    'P03-A09',
    !(medidas.documento as { overflowX: boolean }).overflowX,
    'Sin desborde horizontal del documento en 1440x900',
  );

  // A12/A7: exportación separada en acciones secundarias con alcance y confirmación
  verificar(
    'P031-A07',
    (await page.getByRole('button', { name: 'Exportar datos del paciente' }).count()) === 0 &&
      (await page.getByRole('button', { name: 'Acciones del caso' }).isVisible()),
    'Exportación trasladada a Acciones del caso y fuera de la barra principal',
  );
  const dialogoExport = await abrirExportacionPaciente(page);
  const textoExport = await dialogoExport.innerText();
  await capturar(page, 'exportar-paciente--1440x900--claro', 'claro', { html: true });
  verificar(
    'P03-A12',
    textoExport.includes('datos del paciente') &&
      textoExport.includes('datos personales') &&
      (await dialogoExport.getByLabel('Formato de exportación').isVisible()) &&
      (await dialogoExport.getByRole('button', { name: 'Confirmar y descargar' }).isVisible()),
    'Exportación del paciente en diálogo propio con alcance, formato y confirmación',
  );
  await dialogoExport.getByRole('button', { name: 'Cancelar' }).click();

  // C04: click en enlace de ecografía 3 no inicia trabajo
  const trabajosAntes = solicitudes.filter(
    (s) => s.escenario === 'caso' && s.metodo === 'POST' && s.ruta.startsWith('/api/trabajos'),
  ).length;
  const enlaceAnalisis = page.getByRole('link', { name: /Abrir análisis/ }).last();
  const hrefAnalisis = await enlaceAnalisis.getAttribute('href');
  await enlaceAnalisis.click();
  await page.waitForURL(/\/medico\/pacientes\/pac-001\/inferencia\?caso=demo&imagen=img-3/);
  await page.waitForTimeout(700);
  const trabajosDespues = solicitudes.filter(
    (s) => s.escenario === 'caso' && s.metodo === 'POST' && s.ruta.startsWith('/api/trabajos'),
  ).length;
  verificar(
    'P03-C04',
    hrefAnalisis?.includes('caso=demo') === true &&
      hrefAnalisis?.includes('imagen=img-3') === true &&
      trabajosDespues === trabajosAntes,
    'Navegación a la imagen exacta sin iniciar trabajos de análisis',
  );
  await capturar(page, 'analisis-imagen-exacta--1440x900--claro', 'claro', { html: true });

  // A10: conserva parámetro profundo al cambiar pestaña
  await irCaso(page, '/medico/casos/demo?tab=resultados&inferencia=inf-2', 'claro');
  await esperarCaso(page, 'resultados');
  const urlProfunda = page.url();
  await page.getByRole('tab', { name: 'Ficha clínica' }).click();
  await esperarCaso(page, 'ficha');
  const urlTrasTab = page.url();
  verificar(
    'P03-A10',
    urlProfunda.includes('inferencia=inf-2') &&
      urlTrasTab.includes('inferencia=inf-2') &&
      urlTrasTab.includes('tab=ficha'),
    'Pestañas conservan rutas profundas y el recurso exacto solicitado',
  );
  await irCaso(page, '/medico/casos/demo?tab=resultados', 'claro');
  await esperarCaso(page, 'resultados');
  await capturar(page, 'resultados--1440x900--claro', 'claro', { html: true });
  const textoResultados = await page.locator('body').innerText();
  const enlaceConclusion = page.getByRole('link', { name: 'Ir a conclusión médica' });
  verificar(
    'P031-A08',
    (await enlaceConclusion.isVisible()) &&
      (await enlaceConclusion.getAttribute('href')) === '#conclusion-medica' &&
      (await page.locator('#conclusion-medica').count()) === 1,
    'Acceso directo a la conclusión médica desde Resultados del caso sin duplicar el flujo P02.3',
  );
  verificar(
    'P03-C09',
    !UUID.test(textoResultados) &&
      textoResultados.includes('Ecografía') &&
      textoResultados.includes('Swin'),
    'Selector de historial distingue fecha/modelo/ecografía sin exponer UUID',
  );
  verificar(
    'P03-C11',
    textoResultados.includes('Original') &&
      /Conclusión|Registrar conclusión|Ver conclusión/.test(textoResultados),
    'Se conservan el original y la conclusión médica de P02.3',
  );
  const pdf = page.getByRole('button', { name: /Ver informe PDF|Informe PDF/i }).first();
  verificar(
    'P03-C10',
    (await pdf.count()) > 0,
    'Informe PDF disponible en contexto de la inferencia exacta',
  );

  // C05: confirmación de nuevo análisis
  await irCaso(page, '/medico/casos/demo', 'claro');
  await esperarCaso(page, 'ecografias');
  await page.getByRole('button', { name: 'Nuevo análisis' }).first().click();
  const dialogoNuevo = page.getByRole('dialog', { name: 'Iniciar nuevo análisis' });
  await dialogoNuevo.waitFor();
  const textoNuevo = await dialogoNuevo.innerText();
  await capturar(page, 'confirmar-nuevo-analisis--1440x900--claro', 'claro');
  verificar(
    'P03-C05',
    textoNuevo.includes('resultados y las conclusiones anteriores se conservarán') &&
      (await dialogoNuevo.getByRole('button', { name: 'Iniciar nuevo análisis' }).isVisible()),
    'Nuevo análisis exige confirmación y conserva historial anterior',
  );
  await dialogoNuevo.getByRole('button', { name: 'Cancelar' }).click();

  // D01-D03: cronología
  await irCaso(page, '/medico/casos/demo?tab=cronologia', 'claro');
  await esperarCaso(page, 'cronologia');
  const medidasCron = await capturar(page, 'cronologia--1440x900--claro', 'claro', {
    html: true,
    fullPage: true,
  });
  const textoCron = await page.locator('body').innerText();
  const urlsCron = ((medidasCron.urls as string[]) ?? []).filter((href) => href?.includes('tab='));
  verificar(
    'P03-D01',
    textoCron.includes('Análisis de IA completada') &&
      textoCron.includes('Ficha clínica actualizada') &&
      textoCron.includes('Ecografía cargada'),
    'Cronología distingue eventos y conserva los hitos de la demo',
  );
  verificar(
    'P03-D02',
    /\d{2}:\d{2}/.test(textoCron) &&
      textoCron.includes('19 de noviembre de 2026') &&
      textoCron.indexOf('Ficha clínica actualizada') <
        textoCron.indexOf('Análisis de IA completada'),
    'Fecha y hora institucional visibles con orden descendente estable',
  );
  verificar(
    'P03-D03',
    urlsCron.some((href) => href?.includes('tab=resultados&inferencia=inf-2')) &&
      urlsCron.some((href) => href?.includes('tab=ecografias&imagen=img-3')),
    'Eventos enlazan al recurso exacto cuando está disponible',
  );

  // axe y teclado en la vista principal
  await axe(page, 'cronologia');
  await ctx.close();
}

// ---------------------------------------------------------------------------
// 3. Ficha clínica: estados, borrador, guardia, validación y cierre
// ---------------------------------------------------------------------------
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'ficha');
  await irCaso(page, '/medico/casos/demo?tab=ficha', 'claro');
  await esperarCaso(page, 'ficha');
  const medidasFicha = await capturar(page, 'ficha--1440x900--claro', 'claro', {
    html: true,
    fullPage: true,
  });
  const textoFicha = await page.locator('body').innerText();
  const guardar = page.getByRole('button', { name: 'Guardar cambios' });
  const edadInputs = await page.locator('input[value="46"], input[aria-label*="Edad"]').count();
  const fechasMax = (medidasFicha.fechaMaxima as string[]) ?? [];
  const disciplinas = page.locator('details[id^="ficha-"]');
  const totalSecciones = await disciplinas.count();
  const laboratorio = page.locator('#ficha-laboratorio');
  const abiertoAntes = (await laboratorio.getAttribute('open')) !== null;
  await laboratorio.locator('summary').click();
  const cerrado = (await laboratorio.getAttribute('open')) === null;
  await laboratorio.locator('summary').click();
  const reabierto = (await laboratorio.getAttribute('open')) !== null;
  verificar(
    'P031-A03',
    totalSecciones === 4 && abiertoAntes && cerrado && reabierto,
    'Cuatro secciones plegables independientes con Disclosure nativo y estado preservado',
  );
  const pieGuardar = page.locator('form > div.sticky');
  verificar(
    'P031-A04',
    (await pieGuardar.getByText('Sin cambios pendientes.').isVisible()) &&
      (await pieGuardar.getByRole('button', { name: 'Guardar cambios' }).isVisible()) &&
      (await pieGuardar.evaluate((el) => getComputedStyle(el).position)) === 'sticky',
    'Acción de guardar e indicador de cambios permanecen visibles en pie adhesivo',
  );
  verificar(
    'P03-B01',
    textoFicha.includes('Estado: Abierta') &&
      textoFicha.includes('Ficha clínica') &&
      (await page.getByRole('button', { name: 'Cerrar ficha' }).isVisible()) &&
      (await guardar.isDisabled()),
    'Ficha abierta con estado único, cierre contextual y Guardar deshabilitado sin cambios',
  );
  verificar(
    'P03-B13',
    textoFicha.includes('Edad al registrar el caso') &&
      textoFicha.includes('46 años') &&
      edadInputs === 0,
    'Edad derivada como texto de solo lectura sin input editable',
  );
  verificar(
    'P03-B14',
    textoFicha.includes('Deja vacío si no se dispone del dato') &&
      textoFicha.includes('Unidad de TSH') &&
      textoFicha.includes('Fecha de toma de TSH') &&
      fechasMax.length === 3 &&
      fechasMax.every((valor) => valor === '2026-12-15'),
    'Matriz de laboratorio con valor/unidad/fecha, precisión conservada y fecha máxima local coherente',
  );
  verificar(
    'P03-B15',
    fechasMax.every((valor) => valor === '2026-12-15'),
    'Fecha máxima de tomas usa calendario local (15 dic 2026)',
  );
  verificar(
    'P03-B16',
    (await page.getByRole('checkbox', { name: 'Ninguno' }).isVisible()) &&
      (await page.getByRole('checkbox', { name: 'Puntiformes' }).isChecked()),
    'Focos ecogénicos exponen Ninguno y la selección registrada',
  );
  verificar(
    'P03-B18',
    textoFicha.includes('Categoría TI-RADS registrada') &&
      textoFicha.includes('Puntaje calculado') &&
      (await page.getByLabel('Puntaje calculado').inputValue()) === '7',
    'Categoría registrada y puntaje calculado diferenciados sin discrepancia en fixture válido',
  );
  verificar(
    'P03-B20',
    textoFicha.includes('TR5') &&
      textoFicha.includes('Puntaje calculado') &&
      (await page.getByLabel('Puntaje calculado').inputValue()) === '7',
    'Fixture válido coherente con cálculo TI-RADS y soporte diagnóstico',
  );
  await axe(page, 'ficha');

  // Validación CIE-10
  const cie10 = page.getByLabel('Código CIE-10');
  await cie10.fill('mal');
  await page.getByText('Hay campos por corregir').waitFor();
  const guardarInvalido = await guardar.isDisabled();
  await capturar(page, 'ficha-validacion--1440x900--claro', 'claro', { html: true });
  verificar(
    'P031-A05',
    (await page.evaluate(() => document.activeElement?.id)) === 'ficha-cie10' &&
      (await page.locator('#ficha-diagnostico').getAttribute('open')) !== null,
    'Error de validación abre la sección correspondiente y enfoca el primer campo inválido',
  );
  verificar(
    'P03-B02',
    guardarInvalido &&
      (await page.getByText('Ingresa un formato CIE-10 válido').first().isVisible()),
    'Guardar deshabilitado y error de campo visible con cambios inválidos',
  );
  await cie10.fill('C73');

  // Edición de característica: puntaje pendiente
  const composicion = page.getByLabel('Composición');
  await composicion.selectOption('quistico');
  const puntajePendiente = await page.getByLabel('Puntaje calculado').inputValue();
  verificar(
    'P03-B17',
    puntajePendiente === 'Pendiente de recalcular al guardar' &&
      (await page.getByLabel('Categoría TI-RADS registrada').inputValue()) === 'TR5',
    'Puntaje guardado no se presenta como vigente al editar características; categoría permanece',
  );
  await capturar(page, 'ficha-editada--1440x900--claro', 'claro');

  // B03/B05: guardia de navegación, seguir editando y guardar y continuar
  await page.getByRole('tab', { name: 'Ecografías' }).click();
  const guardia = page.getByRole('dialog', { name: 'Cambios sin guardar' });
  await guardia.waitFor();
  await capturar(page, 'guardia-cambios--1440x900--claro', 'claro', { html: true });
  const textoGuardia = await guardia.innerText();
  verificar(
    'P03-B03',
    textoGuardia.includes('Seguir editando') &&
      textoGuardia.includes('Descartar cambios') &&
      textoGuardia.includes('Guardar y continuar'),
    'Cambiar de pestaña con borrador abre decisión explícita',
  );
  await guardia.getByRole('button', { name: 'Seguir editando' }).click();
  const sigueFicha =
    (await page.getByRole('heading', { name: 'Ficha clínica' }).isVisible()) &&
    (await page.getByLabel('Valor de TSH').inputValue()) === '2.4';
  verificar('P03-B03', sigueFicha, 'Seguir editando conserva pestaña y borrador');
  await page.getByRole('tab', { name: 'Ecografías' }).click();
  await guardia.waitFor();
  const patchRespuesta = page.waitForResponse(
    (r) =>
      r.request().method() === 'PATCH' &&
      new URL(r.url()).pathname.endsWith('/api/casos/demo/ficha'),
  );
  await guardia.getByRole('button', { name: 'Guardar y continuar' }).click();
  const patch = await patchRespuesta;
  await page.waitForURL(
    (url) => url.pathname === '/medico/casos/demo' && url.searchParams.get('tab') === null,
  );
  await esperarCaso(page, 'ecografias');
  verificar(
    'P03-B05',
    patch.status() === 200 &&
      !page.url().includes('tab=ficha') &&
      (await page.getByRole('heading', { name: 'Ecografías del caso' }).isVisible()),
    'Guardar y continuar solo navega tras PATCH confirmado (200)',
  );

  // Historial plegable y detalle
  await page.getByRole('tab', { name: 'Ficha clínica' }).click();
  await esperarCaso(page, 'ficha');
  const textoGuardada = await page.locator('body').innerText();
  const composicionGuardada = await page.getByLabel('Composición').inputValue();
  verificar(
    'P03-B05',
    composicionGuardada === 'quistico' && /historial de versiones \(3\)/i.test(textoGuardada),
    'Guardado confirmado persiste el cambio y actualiza versión e historial',
  );
  const historial = page.locator('summary').filter({ hasText: /Historial de versiones/ });
  await historial.click();
  await page.getByRole('table', { name: 'Historial de versiones de la ficha' }).waitFor();
  await page.getByRole('button', { name: 'Ver cambios' }).first().click();
  const detalleVersion = page.getByRole('dialog');
  await detalleVersion.waitFor();
  await capturar(page, 'historial-version--1440x900--claro', 'claro');
  verificar(
    'P03-B21',
    (await detalleVersion.innerText()).includes('Versión') ||
      (await detalleVersion.innerText()).includes('Cambios'),
    'Historial accesible con versiones reales y detalle de cambios',
  );
  await detalleVersion.getByRole('button', { name: 'Cerrar', exact: true }).last().click();

  // B08: cierre con borrador sucio
  await page.getByLabel('Valor de TSH').fill('3.2');
  await page.getByRole('button', { name: 'Cerrar ficha' }).click();
  const cierre = page.getByRole('dialog', { name: 'Cerrar ficha clínica' });
  await cierre.waitFor();
  const textoCierre = await cierre.innerText();
  await capturar(page, 'cerrar-ficha-sucia--1440x900--claro', 'claro');
  verificar(
    'P03-B08',
    textoCierre.includes('cambios sin guardar') &&
      textoCierre.includes('Guardar y cerrar') &&
      textoCierre.includes('Descartar cambios y cerrar'),
    'Cerrar ficha con borrador exige resolver guardar/descartar/cancelar',
  );
  await cierre.getByRole('button', { name: 'Cancelar' }).click();

  // Ficha cerrada de escenario separado
  await irCaso(page, '/medico/casos/caso-ficha-cerrada?tab=ficha', 'claro');
  await esperarCaso(page, 'ficha');
  const textoCerrada = await page.locator('body').innerText();
  await capturar(page, 'ficha-cerrada--1440x900--claro', 'claro');
  verificar(
    'P03-B01',
    textoCerrada.includes('Estado: Cerrada') &&
      textoCerrada.includes('La ficha está cerrada') &&
      (await page.getByRole('button', { name: 'Reabrir ficha' }).isVisible()),
    'Estado de ficha cerrada correcto y acción de reapertura contextual',
  );
  await ctx.close();
}

// ---------------------------------------------------------------------------
// 4. Consentimientos: registro, evidencia y revocación
// ---------------------------------------------------------------------------
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'consentimientos');
  await irCaso(page, '/medico/casos/demo?tab=consentimientos', 'claro');
  await esperarCaso(page, 'consentimientos');
  await page.getByText('Atención de salud: habilitada para análisis.').waitFor();
  await capturar(page, 'consentimientos--1440x900--claro', 'claro', { html: true });
  const textoCons = await page.locator('body').innerText();
  verificar(
    'P03-C12',
    /atención de salud: habilitada para análisis\./i.test(textoCons) &&
      /versión del texto/i.test(textoCons),
    'Estado habilitante separado del listado y versión visible',
  );
  await page.getByRole('button', { name: 'Registrar consentimiento' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar consentimiento' });
  await dialogo.waitFor();
  const textoDialogo = await dialogo.innerText();
  verificar(
    'P03-C12',
    textoDialogo.includes('no es una firma electrónica') &&
      !/v1/i.test(textoDialogo) &&
      (await dialogo.getByLabel('Finalidad').inputValue()) === '' &&
      (await dialogo.getByLabel('Versión del texto firmado').inputValue()) === '',
    'Finalidad y versión explícitas, sin v1 por defecto',
  );
  await dialogo.getByRole('button', { name: 'Registrar consentimiento' }).click();
  await dialogo.getByText('Selecciona la finalidad aplicable.').waitFor();
  await capturar(page, 'registrar-consentimiento-validacion--1440x900--claro', 'claro', {
    html: true,
  });
  await dialogo.getByLabel('Finalidad').selectOption('atencion_de_salud');
  await dialogo.getByLabel('Versión del texto firmado').fill('2026-10-01');
  await dialogo
    .getByRole('checkbox', {
      name: /Confirmo que registro la evidencia del consentimiento/,
    })
    .check();
  await capturar(page, 'registrar-consentimiento--1440x900--claro', 'claro');
  await dialogo.getByRole('button', { name: 'Registrar consentimiento' }).click();
  await dialogo.waitFor({ state: 'detached' });
  await page.getByText('Atención de salud: habilitada para análisis.').waitFor();
  const filasConsentimiento = await page.locator('table tbody tr').count();
  verificar(
    'P03-C13',
    filasConsentimiento === 2,
    `Registro confirmado y cerrado con evidencia listada; filas=${filasConsentimiento}`,
  );

  // Revocar uno de los dos consentimientos vigentes de atención
  const revocar = page.getByRole('button', { name: 'Revocar' }).first();
  await revocar.click();
  const dialogoRev = page.getByRole('dialog', { name: 'Revocar consentimiento' });
  await dialogoRev.waitFor();
  const textoRev = await dialogoRev.innerText();
  await capturar(page, 'revocar-consentimiento--1440x900--claro', 'claro', { html: true });
  verificar(
    'P03-C14',
    textoRev.includes(
      'Otro consentimiento vigente de atención de salud mantendrá habilitados los nuevos análisis.',
    ) && textoRev.includes('no se cancelan automáticamente'),
    'Revocación muestra consecuencias reales y alcance temporal',
  );
  await dialogoRev.getByRole('button', { name: 'Confirmar revocación' }).click();
  await dialogoRev.waitFor({ state: 'detached' });
  await page.getByText('Revocado').first().waitFor();
  verificar(
    'P03-C16',
    (await page.getByText('Atención de salud: habilitada para análisis.').isVisible()) &&
      (await page.getByText('Revocado').count()) > 0,
    'Revocación confirmada refresca lista y conserva estado habilitante verificado',
  );
  await axe(page, 'consentimientos');
  await ctx.close();
}

// ---------------------------------------------------------------------------
// 5. Matriz de resoluciones y temas, zoom 200% y foco
// ---------------------------------------------------------------------------
const resoluciones: Array<{ ancho: number; alto: number }> = [
  { ancho: 1366, alto: 768 },
  { ancho: 1440, alto: 900 },
  { ancho: 1920, alto: 1080 },
];
for (const tema of ['claro', 'oscuro'] as const) {
  for (const { ancho, alto } of resoluciones) {
    const ctx = await contexto(tema, ancho, alto);
    const page = await ctx.newPage();
    vigilar(page, `matriz-${ancho}x${alto}-${tema}`);
    await irCaso(page, '/medico/casos/demo', tema);
    await esperarCaso(page, 'ecografias');
    const medidas = await capturar(
      page,
      `matriz-caso-ecografias--${ancho}x${alto}--${tema}`,
      tema,
      {
        fullPage: true,
      },
    );
    const documento = medidas.documento as { overflowX: boolean; h: number };
    const encabezado = medidas.encabezado as { visible: boolean; bottom: number } | null;
    const tabs = medidas.tabs as Array<{ texto: string; selected: boolean }>;
    verificar(
      `P03-E01-${ancho}x${alto}-${tema}`,
      !documento.overflowX &&
        Boolean(encabezado?.visible) &&
        tabs.length >= 4 &&
        tabs.some((tab) => tab.selected),
      `Caso a ${ancho}x${alto} ${tema}: sin desborde horizontal, encabezado y pestañas visibles; alto documento ${documento.h}px`,
    );
    await page.getByRole('tab', { name: 'Ficha clínica' }).click();
    await esperarCaso(page, 'ficha');
    const medidasFicha = await capturar(page, `matriz-ficha--${ancho}x${alto}--${tema}`, tema, {
      fullPage: true,
    });
    const docFicha = medidasFicha.documento as { overflowX: boolean };
    verificar(
      `P03-E01-ficha-${ancho}x${alto}-${tema}`,
      !docFicha.overflowX,
      `Ficha a ${ancho}x${alto} ${tema}: sin desborde horizontal`,
    );
    await page.getByRole('tab', { name: 'Resultados' }).click();
    await esperarCaso(page, 'resultados');
    const medidasResultados = await capturar(
      page,
      `matriz-resultados--${ancho}x${alto}--${tema}`,
      tema,
      { fullPage: true },
    );
    const docResultados = medidasResultados.documento as { overflowX: boolean };
    verificar(
      `P031-D19-resultados-${ancho}x${alto}-${tema}`,
      !docResultados.overflowX,
      `Resultados a ${ancho}x${alto} ${tema}: captura única sin desborde horizontal`,
    );
    await ctx.close();
  }
}

// Zoom 200% equivalente y ancho reducido
{
  const ctx = await contexto('claro', 720, 450, 2);
  const page = await ctx.newPage();
  vigilar(page, 'zoom200');
  await irCaso(page, '/medico/casos/demo', 'claro');
  await esperarCaso(page, 'ecografias');
  const medidas = await capturar(page, 'caso-ecografias--zoom200-equivalente', 'claro', {
    fullPage: true,
  });
  const doc = medidas.documento as { overflowX: boolean };
  verificar('P03-E03-zoom', !doc.overflowX, `${notaZoom}; sin desborde horizontal del documento`);
  const dialogo = await abrirExportacionPaciente(page);
  const focoDentro = (await medir(page)).focoEnDialogo === true;
  await page.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'detached' });
  await page.waitForTimeout(150);
  const focoDevuelto = await page.evaluate(() => {
    const activo = document.activeElement as HTMLElement | null;
    return activo?.getAttribute('aria-label') ?? activo?.textContent?.trim().slice(0, 80) ?? '';
  });
  verificar(
    'P03-E03-foco',
    focoDentro && focoDevuelto.includes('Acciones del caso'),
    `Foco dentro del diálogo y devuelto al disparador tras Escape (${focoDevuelto})`,
  );
  log(`Foco tras cerrar diálogo: ${focoDevuelto}`);
  await ctx.close();
}

// Teclado básico en pacientes: el primer Tab entra en enlaces/controles visibles
{
  const ctx = await contexto('claro', 1440, 900);
  const page = await ctx.newPage();
  vigilar(page, 'teclado');
  await page.goto(`${base}/medico/casos/demo?rol=doctor`);
  await esperarCaso(page, 'ecografias');
  await page.keyboard.press('Tab');
  const foco = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const style = el ? getComputedStyle(el) : null;
    return {
      texto: el?.textContent?.trim().slice(0, 80) ?? '',
      outline: style?.outlineStyle ?? '',
      visible: el !== null && !el.hasAttribute('hidden'),
    };
  });
  verificar(
    'P03-E03-teclado',
    foco.visible && foco.texto.length > 0,
    `Tab inicial enfoca control visible: ${JSON.stringify(foco)}`,
  );
  await ctx.close();
}

// ---------------------------------------------------------------------------
// 6. Cierre, informe y comprobaciones de datos
// ---------------------------------------------------------------------------
const decision404 = solicitudes.filter(
  (s) => s.estado === 404 && s.ruta.endsWith('/decision'),
).length;
const erroresEsperados = errores.filter(
  (e) => /Failed to load resource.*404/i.test(e.texto) && decision404 > 0,
);
const erroresSerios = errores.filter(
  (e) =>
    !erroresEsperados.includes(e) &&
    !/Failed to load resource.*40[13]|WebSocket|HMR|vite/i.test(e.texto),
);
verificar(
  'P03-E03-consola',
  erroresSerios.length === 0,
  `Sin errores de consola/pageerror no esperados (${erroresSerios.length})`,
);
const urlsFirmadas = solicitudes.filter((s) => /X-Amz-|Signature=|token=/i.test(s.ruta));
verificar(
  'P03-D06',
  urlsFirmadas.length === 0 && !PII.test(JSON.stringify(solicitudes)),
  'Registro de solicitudes sin URLs firmadas ni PII',
);
const axeViolaciones = axeResultados.reduce((total, item) => total + item.violaciones, 0);
verificar(
  'P03-E03-axe',
  axeViolaciones === 0,
  `axe WCAG 2.1 AA sobre vistas clave: ${axeViolaciones} violaciones (${axeResultados.length} vistas)`,
);

const resumen = {
  base,
  fecha: new Date().toISOString(),
  reloj: RELOJ,
  zona: ZONA,
  notaZoom,
  verificaciones,
  capturas,
  errores,
  erroresSerios,
  solicitudes,
  axe: axeResultados,
  resumen: {
    total: verificaciones.length,
    pass: verificaciones.filter((v) => v.ok).length,
    fail: verificaciones.filter((v) => !v.ok).length,
    capturas: capturas.length,
  },
};
writeFileSync(join(salida, 'resultados.json'), JSON.stringify(resumen, null, 2), 'utf8');
writeFileSync(join(salida, 'resultados.log'), lineasLog.join('\n') + '\n', 'utf8');
writeFileSync(
  join(salida, 'logs', 'solicitudes.json'),
  JSON.stringify(solicitudes, null, 2),
  'utf8',
);
writeFileSync(join(salida, 'logs', 'axe.json'), JSON.stringify(axeResultados, null, 2), 'utf8');
log(
  `Resumen: ${resumen.resumen.pass}/${resumen.resumen.total} PASS, ${resumen.resumen.fail} FAIL, ${resumen.resumen.capturas} capturas`,
);
await browser.close();
if (resumen.resumen.fail > 0) process.exit(1);
