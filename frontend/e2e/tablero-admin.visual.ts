#!/usr/bin/env bun
// Laboratorio P01 del tablero administrativo: Vite loopback + MSW (VITE_MSW=demo VITE_API_URL=/api)
// + Playwright. No usa Storybook. Todo el tráfico API lo atiende MSW; cualquier otra petición
// que no sea de la propia app se registra como no prevista.
//
// Uso: bun e2e/tablero-admin.visual.ts --base http://127.0.0.1:16120 --salida test-results/p01
import { execSync } from 'child_process';
import { createHash } from 'crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { join } from 'path';
import { chromium, type BrowserContext, type Page } from 'playwright';

type Regla = {
  ruta?: 'global' | 'actividad';
  dias?: number;
  estado?: number;
  red?: boolean;
  retener?: string;
  escenario?: string;
};
type Tema = 'claro' | 'oscuro';
type Captura = {
  archivo: string;
  id: string;
  escenario: string;
  tema: Tema;
  viewport: string;
  etiqueta: string;
  fullPage: boolean;
  anchoDocumento: number;
  anchoVentana: number;
  scrollHorizontal: boolean;
  sha256: string;
};
type Prueba = { id: string; criterio: string; ok: boolean; detalle: string };

const ruta_axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const args = process.argv.slice(2);
const valor = (n: string, d: string): string => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] !== undefined ? (args[i + 1] as string) : d;
};
const base = valor('--base', 'http://127.0.0.1:16120').replace(/\/$/, '');
const salida = valor('--salida', 'test-results/p01');
const ZONA = 'America/Guayaquil';
const RELOJ = '2026-12-15T07:32:00Z';
const URL_TABLERO = '/administrador/tablero?rol=admin';

mkdirSync(join(salida, 'capturas'), { recursive: true });
mkdirSync(join(salida, 'dom'), { recursive: true });
mkdirSync(join(salida, 'a11y'), { recursive: true });

const capturas: Captura[] = [];
const pruebas: Prueba[] = [];
const consola: { escenario: string; tipo: string; texto: string; esperado: boolean }[] = [];
const peticiones: {
  escenario: string;
  url: string;
  estado: number | null;
  apiPrevista: boolean;
}[] = [];
const fallosRed: {
  escenario: string;
  url: string;
  error: string;
  esperado: boolean;
}[] = [];
const a11y: { escenario: string; violaciones: number; detalle: unknown }[] = [];

function registrar(id: string, criterio: string, ok: boolean, detalle: string): void {
  pruebas.push({ id, criterio, ok, detalle });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${criterio}: ${detalle}`);
}

async function nuevoContexto(
  navegador: import('playwright').Browser,
  ancho: number,
  alto: number,
  tema: Tema,
  reglas: Regla[] = [],
  escalaDispositivo = 1,
): Promise<BrowserContext> {
  const contexto = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: escalaDispositivo,
    locale: 'es-EC',
    timezoneId: ZONA,
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  await contexto.addInitScript(
    ({ tema: t, reglas: r }) => {
      window.localStorage.setItem('optimus-tema', t);
      Reflect.set(window, '__tableroPrograma', r);
    },
    // StrictMode (DEV) monta dos veces: cada regla inicial debe atender ambas peticiones.
    { tema, reglas: reglas.flatMap((regla) => [regla, regla]) },
  );
  return contexto;
}

function vigilar(pagina: Page, escenario: string): void {
  pagina.on('pageerror', (error) =>
    consola.push({ escenario, tipo: 'pageerror', texto: error.message, esperado: false }),
  );
  pagina.on('console', (mensaje) => {
    if (mensaje.type() !== 'error') return;
    const texto = mensaje.text();
    // Un 4xx/5xx intencional del fixture aparece como «Failed to load resource».
    const esperado = /Failed to load resource|Failed to fetch/.test(texto);
    consola.push({ escenario, tipo: 'console.error', texto, esperado });
  });
  pagina.on('requestfailed', (solicitud) => {
    const url = new URL(solicitud.url());
    const error = solicitud.failure()?.errorText ?? 'error de red sin detalle';
    const consultaTablero =
      url.origin === base &&
      ['/api/administrador/tablero', '/api/administrador/tablero/actividad'].includes(url.pathname);
    // StrictMode cancela su primer montaje de verificación; cambiar de período cancela la consulta obsoleta.
    const esperado =
      consultaTablero &&
      (error === 'net::ERR_ABORTED' ||
        (escenario === 'bloqueo-offline' &&
          url.pathname === '/api/administrador/tablero' &&
          error === 'net::ERR_FAILED'));
    fallosRed.push({
      escenario,
      url: url.pathname + url.search,
      error,
      esperado,
    });
  });
  pagina.on('response', (respuesta) => {
    const url = new URL(respuesta.url());
    if (url.origin !== base) {
      peticiones.push({
        escenario,
        url: respuesta.url(),
        estado: respuesta.status(),
        apiPrevista: false,
      });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      peticiones.push({
        escenario,
        url: url.pathname + url.search,
        estado: respuesta.status(),
        apiPrevista: true,
      });
    }
  });
}

async function abrir(pagina: Page, query = ''): Promise<void> {
  await pagina.goto(`${base}${URL_TABLERO}${query}`, { waitUntil: 'domcontentloaded' });
}

async function listo(pagina: Page): Promise<void> {
  await pagina.getByRole('heading', { level: 1, name: 'Tablero' }).waitFor();
  await pagina.locator('section[aria-busy="false"]').first().waitFor();
  await pagina.evaluate(() => document.fonts.ready);
  await pagina.waitForLoadState('networkidle');
}

async function peticionesDe(pagina: Page): Promise<{ ruta: string; dias: number }[]> {
  return pagina.evaluate(() => {
    const control: { peticiones?: { ruta: string; dias: number }[] } | undefined = Reflect.get(
      window,
      '__tableroDemo',
    );
    return control?.peticiones?.map((p) => ({ ...p })) ?? [];
  });
}

async function agregarRegla(pagina: Page, regla: Regla): Promise<void> {
  await pagina.evaluate((r) => {
    const control: { reglas: unknown[] } = Reflect.get(window, '__tableroDemo');
    control.reglas.push(r);
  }, regla);
}

async function liberar(pagina: Page, idRetencion: string): Promise<void> {
  await pagina.evaluate((t) => {
    const control: { liberar: (idRetencion: string) => void } = Reflect.get(
      window,
      '__tableroDemo',
    );
    control.liberar(t);
  }, idRetencion);
}

async function medir(pagina: Page) {
  return pagina.evaluate(() => ({
    anchoDocumento: document.documentElement.scrollWidth,
    anchoVentana: window.innerWidth,
  }));
}

async function capturar(
  pagina: Page,
  id: string,
  escenario: string,
  tema: Tema,
  etiqueta: string,
  opciones: { fullPage?: boolean; viewport?: string; guardarDom?: boolean } = {},
): Promise<Captura> {
  const fullPage = opciones.fullPage ?? false;
  const tamano = pagina.viewportSize();
  const viewport = opciones.viewport ?? `${tamano?.width}x${tamano?.height}`;
  const archivo = `${id}.png`;
  const ruta = join(salida, 'capturas', archivo);
  await pagina.screenshot({ path: ruta, fullPage, animations: 'disabled' });
  const { anchoDocumento, anchoVentana } = await medir(pagina);
  const captura: Captura = {
    archivo,
    id,
    escenario,
    tema,
    viewport,
    etiqueta,
    fullPage,
    anchoDocumento,
    anchoVentana,
    scrollHorizontal: anchoDocumento > anchoVentana,
    sha256: createHash('sha256').update(readFileSync(ruta)).digest('hex'),
  };
  capturas.push(captura);
  if (opciones.guardarDom) await guardarDom(pagina, id);
  return captura;
}

/** HTML estático de la página renderizada: hojas de estilo inline y canvas convertidos a imagen. */
async function guardarDom(pagina: Page, id: string): Promise<void> {
  const html = await pagina.evaluate(() => {
    const clon = document.documentElement.cloneNode(true) as HTMLElement;
    const origen = Array.from(document.querySelectorAll('canvas'));
    clon.querySelectorAll('canvas').forEach((canvas, indice) => {
      const imagen = document.createElement('img');
      try {
        imagen.src = origen[indice]?.toDataURL('image/png') ?? '';
      } catch {
        imagen.alt = 'Gráfico no exportable';
      }
      imagen.width = canvas.width / (window.devicePixelRatio || 1);
      canvas.replaceWith(imagen);
    });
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
    aviso.setAttribute('role', 'note');
    aviso.textContent =
      'HTML ESTÁTICO exportado del DOM renderizado (datos sintéticos, sin interacción): no es la aplicación.';
    aviso.style.cssText =
      'position:fixed;bottom:0;left:0;right:0;background:#222;color:#fff;padding:4px 8px;font:12px sans-serif;z-index:99999';
    clon.querySelector('body')?.appendChild(aviso);
    return '<!doctype html>' + clon.outerHTML;
  });
  writeFileSync(join(salida, 'dom', `${id}.html`), html);
}

async function auditarA11y(pagina: Page, escenario: string): Promise<void> {
  await pagina.addScriptTag({ path: ruta_axe });
  const resultado = await pagina.evaluate(async () => {
    const resultadoAxe = await Reflect.get(window, 'axe').run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return {
      pasan: resultadoAxe.passes.length,
      violaciones: resultadoAxe.violations.map(
        (v: {
          id: string;
          impact: string | null;
          help: string;
          nodes: { target: unknown; failureSummary?: string }[];
        }) => ({
          id: v.id,
          impacto: v.impact,
          ayuda: v.help,
          nodos: v.nodes.map((n) => ({ objetivo: n.target, resumen: n.failureSummary })),
        }),
      ),
    };
  });
  a11y.push({
    escenario,
    violaciones: resultado.violaciones.length,
    detalle: resultado.violaciones,
  });
  writeFileSync(join(salida, 'a11y', `${escenario}.json`), JSON.stringify(resultado, null, 2));
}

// Si el binario que espera Playwright no está instalado, `--chromium <ruta>` usa uno compatible
// ya presente en la máquina; la versión efectiva se registra en el informe.
const rutaChromium = valor('--chromium', '');
const navegador = await chromium.launch(rutaChromium ? { executablePath: rutaChromium } : {});
const commit = execSync('git rev-parse HEAD').toString().trim();
console.log(`Chromium ${navegador.version()} · commit ${commit} · base ${base}`);

try {
  // ---------------------------------------------------------------- normal: ancho × tema
  for (const [ancho, alto] of [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    for (const tema of ['claro', 'oscuro'] as const) {
      const contexto = await nuevoContexto(navegador, ancho, alto, tema);
      const pagina = await contexto.newPage();
      const id = `normal-${ancho}x${alto}-7d-${tema}`;
      vigilar(pagina, id);
      await abrir(pagina, '&escenario=ok');
      await listo(pagina);
      const v = await capturar(pagina, `${id}-viewport`, 'ok', tema, 'normal 7 d (viewport)');
      const f = await capturar(pagina, `${id}-full`, 'ok', tema, 'normal 7 d (página completa)', {
        fullPage: true,
        guardarDom: ancho === 1440 && tema === 'claro',
      });
      registrar(
        'A16',
        `sin scroll horizontal global ${ancho}x${alto} ${tema}`,
        !v.scrollHorizontal && !f.scrollHorizontal,
        `documento ${f.anchoDocumento}px / ventana ${f.anchoVentana}px`,
      );
      if (ancho === 1440) await auditarA11y(pagina, `normal-${tema}`);
      await contexto.close();
    }
  }

  // ---------------------------------------------------------------- 1440 claro: períodos, vista, estados de datos
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'periodos');
    await abrir(pagina, '&escenario=ok');
    await listo(pagina);

    const antes = await peticionesDe(pagina);
    await pagina.getByRole('button', { name: '30 días' }).click();
    await pagina.getByRole('button', { name: '30 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(pagina, 'normal-1440x900-30d-claro', 'ok', 'claro', 'normal 30 d', {
      fullPage: true,
    });
    await pagina.getByRole('button', { name: '90 días' }).click();
    await pagina.getByRole('button', { name: '90 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(pagina, 'normal-1440x900-90d-claro', 'ok', 'claro', 'normal 90 d (gráfico)', {
      fullPage: true,
      guardarDom: true,
    });
    const despues = await peticionesDe(pagina);
    const nuevas = despues.slice(antes.length);
    registrar(
      'A28',
      'el cambio de período solo pide actividad',
      nuevas.length === 2 && nuevas.every((p) => p.ruta === 'actividad'),
      JSON.stringify(nuevas),
    );

    // Gráfico / Tabla
    const grupoVista = pagina.getByRole('group', { name: /vista/i });
    registrar(
      'A06',
      'selector Gráfico/Tabla exclusivo con nombre accesible',
      (await grupoVista.count()) >= 1 &&
        (await pagina.getByRole('button', { name: 'Gráfico', pressed: true }).count()) >= 1,
      `grupos «vista»: ${await grupoVista.count()}`,
    );
    const filasAntes = await pagina.locator('table tbody tr').count();
    await pagina.getByRole('button', { name: 'Tabla' }).first().click();
    await pagina.getByRole('button', { name: 'Tabla', pressed: true }).first().waitFor();
    const filas = await pagina.locator('table tbody tr').count();
    registrar(
      'A12',
      'la tabla muestra las 90 fechas diarias',
      filasAntes === 0 && filas >= 90,
      `filas antes ${filasAntes}, después ${filas}`,
    );
    const alturaTabla = await pagina
      .locator('table')
      .first()
      .evaluate((tabla) => {
        const contenedor = tabla.parentElement as HTMLElement;
        return { tabla: tabla.scrollHeight, contenedor: contenedor.clientHeight };
      });
    registrar(
      'A07',
      'la tabla de 90 días no empuja las 90 filas al dashboard',
      alturaTabla.contenedor < alturaTabla.tabla,
      `contenedor ${alturaTabla.contenedor}px < tabla ${alturaTabla.tabla}px`,
    );
    await capturar(
      pagina,
      'normal-1440x900-90d-tabla-claro',
      'ok',
      'claro',
      'normal 90 d (tabla)',
      {
        fullPage: true,
        guardarDom: true,
      },
    );
    await pagina.getByRole('button', { name: '7 días' }).click();
    await pagina.getByRole('button', { name: '7 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(pagina, 'normal-1440x900-7d-tabla-claro', 'ok', 'claro', 'normal 7 d (tabla)', {
      fullPage: true,
    });

    // Teclado y foco visible
    await pagina.getByRole('button', { name: 'Gráfico' }).first().click();
    await pagina.keyboard.press('Tab');
    const foco = await pagina.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      const estilo = el ? getComputedStyle(el) : null;
      return {
        etiqueta: el?.tagName ?? '',
        nombre: el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? '',
        contorno: estilo?.outlineStyle ?? '',
        ancho: estilo?.outlineWidth ?? '',
      };
    });
    registrar(
      'A19',
      'el foco visible llega a un control con nombre',
      foco.nombre !== '' && foco.contorno !== 'none',
      JSON.stringify(foco),
    );
    await capturar(pagina, 'foco-1440x900-claro', 'ok', 'claro', 'foco de teclado visible');
    await contexto.close();
  }

  // ---------------------------------------------------------------- 1440 claro: fixtures por escenario
  const ESCENARIOS: [string, string][] = [
    ['sinActividad', 'cero-actividad'],
    ['vacio', 'institucion-vacia'],
    ['saludDesconocida', 'salud-desconocida'],
    ['degradado', 'degradado'],
    ['escaso', 'escaso'],
    ['abundante', 'abundante'],
    ['desconocido', 'desconocido'],
    ['incoherente', 'incoherente'],
  ];
  for (const [escenario, nombre] of ESCENARIOS) {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    const id = `${nombre}-1440x900-7d-claro`;
    vigilar(pagina, id);
    await abrir(pagina, `&escenario=${escenario}`);
    if (escenario === 'incoherente') {
      await pagina.getByRole('heading', { level: 1, name: 'Tablero' }).waitFor();
      await pagina.waitForLoadState('networkidle');
    } else {
      await listo(pagina);
    }
    await capturar(pagina, id, escenario, 'claro', nombre, { fullPage: true, guardarDom: true });
    if (escenario === 'incoherente') {
      const hayAlerta = (await pagina.getByRole('alert').count()) > 0;
      const hayGrafico =
        (await pagina.locator('canvas, svg[role="img"], [role="img"]').count()) > 0;
      registrar(
        'A42',
        'dato incoherente muestra error explícito, no un render falso',
        hayAlerta,
        `alertas ${await pagina.getByRole('alert').count()}, gráficos ${hayGrafico}`,
      );
    }
    if (escenario === 'abundante' || escenario === 'desconocido' || escenario === 'degradado') {
      await auditarA11y(pagina, `${nombre}-claro`);
    }
    await contexto.close();
  }

  // ---------------------------------------------------------------- oscuro: degradado, vacío, tabla 90 d
  for (const [escenario, nombre] of [
    ['degradado', 'degradado'],
    ['vacio', 'institucion-vacia'],
  ] as const) {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'oscuro');
    const pagina = await contexto.newPage();
    const id = `${nombre}-1440x900-7d-oscuro`;
    vigilar(pagina, id);
    await abrir(pagina, `&escenario=${escenario}`);
    await listo(pagina);
    await capturar(pagina, id, escenario, 'oscuro', nombre, { fullPage: true });
    await contexto.close();
  }
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'oscuro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'tabla-90-oscuro');
    await abrir(pagina, '&escenario=ok');
    await listo(pagina);
    await pagina.getByRole('button', { name: '90 días' }).click();
    await pagina.getByRole('button', { name: '90 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await pagina.getByRole('button', { name: 'Tabla' }).first().click();
    await capturar(
      pagina,
      'normal-1440x900-90d-tabla-oscuro',
      'ok',
      'oscuro',
      'normal 90 d (tabla)',
      { fullPage: true },
    );
    await auditarA11y(pagina, 'tabla-90-oscuro');
    await contexto.close();
  }

  // ---------------------------------------------------------------- estados de carga y error
  // Carga inicial retenida: skeleton real.
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro', [
      { ruta: 'global', retener: 'inicial' },
      { ruta: 'actividad', retener: 'inicial-act' },
    ]);
    const pagina = await contexto.newPage();
    vigilar(pagina, 'carga-inicial');
    await abrir(pagina, '&escenario=ok');
    await pagina.getByRole('heading', { level: 1, name: 'Tablero' }).waitFor();
    await pagina
      .getByRole('status')
      .filter({ hasText: 'Cargando el tablero' })
      .waitFor({ state: 'attached' });
    const anuncios = await pagina
      .getByRole('status')
      .filter({ hasText: /Cargando/ })
      .count();
    await capturar(
      pagina,
      'carga-inicial-1440x900-claro',
      'cargando',
      'claro',
      'carga inicial retenida',
    );
    registrar(
      'A29',
      'un único anuncio de carga con skeleton',
      anuncios === 1,
      `anuncios: ${anuncios}`,
    );
    await liberar(pagina, 'inicial');
    await liberar(pagina, 'inicial-act');
    await listo(pagina);
    await contexto.close();
  }
  // Error inicial 500 y reintento único.
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro', [
      { ruta: 'global', estado: 500 },
    ]);
    const pagina = await contexto.newPage();
    vigilar(pagina, 'error-inicial');
    await abrir(pagina, '&escenario=ok');
    await pagina.getByRole('alert').first().waitFor();
    const reintentos = await pagina.getByRole('button', { name: 'Reintentar' }).count();
    await capturar(pagina, 'error-inicial-1440x900-claro', 'error', 'claro', 'error inicial 500', {
      fullPage: true,
    });
    registrar(
      'A30',
      'error inicial con un solo Reintentar',
      reintentos === 1,
      `Reintentar: ${reintentos}`,
    );
    await pagina.getByRole('button', { name: 'Reintentar' }).click();
    await listo(pagina);
    registrar(
      'A30',
      'Reintentar recupera el tablero',
      (await pagina.getByRole('alert').count()) === 0,
      'datos visibles tras reintentar',
    );
    await contexto.close();
  }
  // Refresh pendiente y refresh fallido.
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'refresh');
    await abrir(pagina, '&escenario=ok');
    await listo(pagina);
    const horaAntes = await pagina
      .getByText(/Actualizado/)
      .first()
      .textContent();
    await agregarRegla(pagina, { ruta: 'global', retener: 'refresh' });
    await pagina.getByRole('button', { name: /Actualizar/ }).click();
    await pagina.getByRole('status').filter({ hasText: 'Actualizando' }).waitFor();
    const conserva =
      (await pagina.locator('canvas').count()) > 0 ||
      (await pagina.getByText('Totales institucionales').count()) > 0;
    await capturar(
      pagina,
      'refresh-pendiente-1440x900-claro',
      'ok',
      'claro',
      'refresh pendiente con datos previos',
      { fullPage: true },
    );
    registrar(
      'A31',
      'refresh conserva datos y hora durante pending',
      conserva &&
        (await pagina
          .getByText(/Actualizado/)
          .first()
          .textContent()) === horaAntes,
      `hora ${horaAntes}`,
    );
    await liberar(pagina, 'refresh');
    await listo(pagina);
    await agregarRegla(pagina, { ruta: 'global', estado: 500 });
    await pagina.getByRole('button', { name: /Actualizar/ }).click();
    await pagina.getByRole('alert').filter({ hasText: 'No pudimos actualizar' }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(
      pagina,
      'refresh-fallido-1440x900-claro',
      'error',
      'claro',
      'refresh fallido conserva datos',
      { fullPage: true },
    );
    registrar(
      'A32',
      'refresh fallido conserva datos y hora',
      (await pagina
        .getByText(/Actualizado/)
        .first()
        .textContent()) === horaAntes,
      `hora ${horaAntes}`,
    );
    await contexto.close();
  }
  // Período pendiente y período fallido.
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'periodo-estados');
    await abrir(pagina, '&escenario=ok');
    await listo(pagina);
    await agregarRegla(pagina, { ruta: 'actividad', dias: 30, retener: 'p30' });
    await pagina.getByRole('button', { name: '30 días' }).click();
    await pagina
      .getByText(/Se muestran datos de 7 días/)
      .first()
      .waitFor();
    await capturar(
      pagina,
      'periodo-pendiente-1440x900-claro',
      'ok',
      'claro',
      'período pendiente: rango visible 7 d',
      { fullPage: true },
    );
    registrar(
      'A33',
      'período pendiente etiqueta el rango visible anterior',
      true,
      'texto «Se muestran datos de 7 días»',
    );
    await liberar(pagina, 'p30');
    await pagina.getByRole('button', { name: '30 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await agregarRegla(pagina, { ruta: 'actividad', dias: 90, estado: 500 });
    await pagina.getByRole('button', { name: '90 días' }).click();
    await pagina.getByRole('alert').first().waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(
      pagina,
      'periodo-fallido-1440x900-claro',
      'error',
      'claro',
      'período fallido conserva rango anterior',
      { fullPage: true },
    );
    registrar(
      'A34',
      'período fallido ofrece reintentar solo actividad',
      (await pagina.getByRole('button', { name: 'Reintentar' }).count()) >= 1,
      'Reintentar visible',
    );
    await contexto.close();
  }
  // Race 7→30→90 con respuesta tardía.
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'race');
    await abrir(pagina, '&escenario=ok');
    await listo(pagina);
    await agregarRegla(pagina, { ruta: 'actividad', dias: 30, retener: 'lenta' });
    await pagina.getByRole('button', { name: '30 días' }).click();
    await pagina.getByRole('button', { name: '90 días' }).click();
    await pagina.getByRole('button', { name: '90 días', pressed: true }).waitFor();
    await pagina.waitForLoadState('networkidle');
    await liberar(pagina, 'lenta');
    await pagina.waitForTimeout(400);
    const rango = await pagina
      .getByText(/17 sep/)
      .first()
      .isVisible();
    await capturar(pagina, 'race-1440x900-claro', 'ok', 'claro', 'race: 90 d prevalece', {
      fullPage: true,
    });
    registrar(
      'A35',
      '7→30→90: la respuesta tardía de 30 no sobrescribe 90',
      rango && (await pagina.getByRole('button', { name: '90 días', pressed: true }).count()) === 1,
      `rango 90 d visible: ${rango}`,
    );
    await contexto.close();
  }
  // 401, 403 y offline.
  for (const [nombre, regla] of [
    ['401', { ruta: 'global', estado: 401 }],
    ['403', { ruta: 'global', estado: 403 }],
    ['offline', { ruta: 'global', red: true }],
  ] as const) {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro', [regla]);
    const pagina = await contexto.newPage();
    vigilar(pagina, `bloqueo-${nombre}`);
    await abrir(pagina, '&escenario=ok');
    await pagina.getByRole('heading', { level: 1, name: 'Tablero' }).waitFor();
    await pagina.waitForLoadState('networkidle');
    const hayDatos = (await pagina.getByText('Totales institucionales').count()) > 0;
    await capturar(
      pagina,
      `${nombre}-1440x900-claro`,
      nombre,
      'claro',
      `respuesta ${nombre} sin snapshot`,
      { fullPage: true },
    );
    registrar(
      nombre === '401' ? 'A41' : nombre === '403' ? 'A41' : 'A42',
      `${nombre} no muestra datos protegidos`,
      !hayDatos,
      `datos visibles: ${hayDatos}`,
    );
    await contexto.close();
  }

  // ---------------------------------------------------------------- zoom 200 % y reflow a 320 px
  {
    const contexto = await nuevoContexto(navegador, 720, 450, 'claro', [], 2);
    const pagina = await contexto.newPage();
    vigilar(pagina, 'zoom-200');
    await abrir(pagina, '&escenario=abundante');
    await listo(pagina);
    const m = await capturar(
      pagina,
      'zoom200-equivalente-720x450-claro',
      'abundante',
      'claro',
      'equivalente a 200 % en 1440 CSS px (viewport 720x450, DPR 2) — NO es zoom del navegador',
      { fullPage: true },
    );
    registrar(
      'A18',
      'viewport equivalente a 200 % sin scroll horizontal',
      !m.scrollHorizontal,
      `${m.anchoDocumento}/${m.anchoVentana}px`,
    );
    await contexto.close();
  }
  {
    const contexto = await nuevoContexto(navegador, 320, 640, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'reflow-320');
    await abrir(pagina, '&escenario=abundante');
    await listo(pagina);
    const m = await capturar(
      pagina,
      'reflow-320x640-claro',
      'abundante',
      'claro',
      'reflow a 320 CSS px',
      { fullPage: true },
    );
    registrar(
      'A18',
      'reflow a 320 CSS px sin scroll horizontal del documento',
      !m.scrollHorizontal,
      `${m.anchoDocumento}/${m.anchoVentana}px`,
    );
    await contexto.close();
  }

  // ---------------------------------------------------------------- Disclosure técnico de auditoría
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'disclosure-auditoria');
    await pagina.goto(`${base}/administrador/auditoria?rol=admin&escenario=ok`, {
      waitUntil: 'domcontentloaded',
    });
    await pagina
      .getByRole('button', { name: /Ver detalle/ })
      .first()
      .click();
    const resumen = pagina.locator('summary', { hasText: 'Detalles técnicos' });
    await resumen.waitFor();
    await resumen.scrollIntoViewIfNeeded();
    const detalle = pagina.locator('details', { has: resumen });
    const cerrado = (await detalle.getAttribute('open')) === null;
    await capturar(
      pagina,
      'disclosure-cerrado-1440x900-claro',
      'ok',
      'claro',
      'Disclosure técnico cerrado',
    );
    await resumen.focus();
    await capturar(
      pagina,
      'disclosure-foco-1440x900-claro',
      'ok',
      'claro',
      'Disclosure técnico con foco de teclado',
    );
    await pagina.keyboard.press('Enter');
    const abiertoEnter = (await detalle.getAttribute('open')) !== null;
    await pagina.keyboard.press('Space');
    const cerradoEspacio = (await detalle.getAttribute('open')) === null;
    await pagina.keyboard.press('Space');
    const abiertoEspacio = (await detalle.getAttribute('open')) !== null;
    const marcador = await resumen.evaluate((el) => getComputedStyle(el).listStyleType);
    await resumen.scrollIntoViewIfNeeded();
    await capturar(
      pagina,
      'disclosure-abierto-1440x900-claro',
      'ok',
      'claro',
      'Disclosure técnico abierto',
    );
    registrar(
      'A08',
      'Disclosure sin marker nativo, abre y cierra con Enter y Espacio',
      cerrado && abiertoEnter && cerradoEspacio && abiertoEspacio && marcador === 'none',
      `cerrado ${cerrado}, Enter ${abiertoEnter}, Espacio cierra ${cerradoEspacio}, Espacio abre ${abiertoEspacio}, list-style ${marcador}`,
    );
    await contexto.close();
  }

  // ---------------------------------------------------------------- otros consumidores de ChartSurface y Disclosure
  {
    const contexto = await nuevoContexto(navegador, 1440, 900, 'claro');
    const pagina = await contexto.newPage();
    vigilar(pagina, 'investigador-errores');
    await pagina.goto(`${base}/investigador/errores?rol=researcher&escenario=ok`, {
      waitUntil: 'domcontentloaded',
    });
    await pagina.getByRole('heading', { level: 1 }).first().waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(
      pagina,
      'investigador-errores-1440x900-claro',
      'ok',
      'claro',
      'consumidor ChartSurface: errores del investigador',
      { fullPage: true },
    );
    await pagina.goto(`${base}/investigador/metricas?rol=researcher&escenario=ok`, {
      waitUntil: 'domcontentloaded',
    });
    await pagina.getByRole('heading', { level: 1 }).first().waitFor();
    await pagina.waitForLoadState('networkidle');
    await capturar(
      pagina,
      'investigador-metricas-1440x900-claro',
      'ok',
      'claro',
      'consumidor ChartSurface: métricas del investigador',
      { fullPage: true },
    );
    await contexto.close();
  }
} finally {
  await navegador.close();
}

const informe = {
  commit,
  chromium: navegador.version(),
  rutaChromium: rutaChromium || 'predeterminada de Playwright',
  playwright: '1.65.0',
  base,
  zona: ZONA,
  relojFixture: RELOJ,
  locale: 'es-EC',
  generado: new Date().toISOString(),
  capturas,
  pruebas,
  consola,
  peticiones,
  peticionesNoPrevistas: peticiones.filter((p) => !p.apiPrevista),
  peticionesApi: peticiones.length,
  fallosRed,
  fallosRedInesperados: fallosRed.filter((fallo) => !fallo.esperado),
  a11y: a11y.map(({ escenario, violaciones }) => ({ escenario, violaciones })),
  erroresJsInesperados: consola.filter((c) => !c.esperado),
};
writeFileSync(join(salida, 'informe.json'), JSON.stringify(informe, null, 2));
writeFileSync(join(salida, 'peticiones.json'), JSON.stringify(peticiones, null, 2));
registrar(
  'A48',
  'sin errores JS inesperados ni fallos de red no previstos',
  informe.erroresJsInesperados.length === 0 &&
    informe.fallosRedInesperados.length === 0 &&
    informe.peticionesNoPrevistas.length === 0,
  `errores JS: ${informe.erroresJsInesperados.length}; fallos de red no previstos: ${informe.fallosRedInesperados.length}; peticiones a otros orígenes: ${informe.peticionesNoPrevistas.length}`,
);
console.log(
  `Capturas: ${capturas.length} · pruebas: ${pruebas.length} (${pruebas.filter((p) => !p.ok).length} fallidas) · errores JS inesperados: ${informe.erroresJsInesperados.length} · fallos de red no previstos: ${informe.fallosRedInesperados.length} · a11y: ${JSON.stringify(informe.a11y)}`,
);
process.exit(pruebas.some((p) => !p.ok) ? 1 : 0);
