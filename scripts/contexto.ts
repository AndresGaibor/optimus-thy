// Índice de contexto local, sin inferencia ni lectura de archivos de referencia masivos.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, join, isAbsolute, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const EX = new Set([
  "node_modules",
  "dist",
  ".git",
  ".codegraph",
  "catalogo-static",
  ".venv",
  "__pycache__",
  ".mypy_cache",
  ".pytest_cache",
  ".ruff_cache",
  "coverage",
  ".storybook-cache",
  ".cache",
  ".tsbuildinfo",
  "test-results",
  "playwright-report",
]);
const BIN =
  /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|eot|mp4|webm|zip|gz|tar|keras|h5|pt|pth|onnx|ckpt|pyc|lock|sqlite3?|p12|pem|key)$/i;
const SECRET =
  /(?:^|\/)(?:\.env(?:\.|$)|secrets?(?:\/|$)|credentials?(?:\/|$))/i;
const TEST = /(^|\/)(tests?|__tests__)\//;
const isTest = (p: string) => TEST.test(p) || /\.(test|spec)\.[^.]+$/.test(p);
const AREAS: Record<string, { terms: string[]; docs: string[] }> = {
  pacientes: {
    terms: ["paciente", "identidad"],
    docs: [
      "docs/agents/backend.md",
      "docs/agents/frontend.md",
      "docs/cumplimiento/revision-privacidad-busqueda-identidad-p02.1.md",
      "docs/arquitectura/modelo-de-datos-v1.md",
    ],
  },
  roles: {
    terms: ["rol", "role", "permis", "auth"],
    docs: [
      "docs/agents/seguridad.md",
      "docs/adr/ADR-013-multirol-rol-activo.md",
    ],
  },
  usuarios: {
    terms: ["usuario", "user", "auth"],
    docs: ["docs/agents/backend.md", "docs/agents/seguridad.md"],
  },
  inferencia: {
    terms: ["inferen", "resultado", "/ia/"],
    docs: ["docs/arquitectura/servicio-ia.md", "docs/agents/seguridad.md"],
  },
  ia: {
    terms: ["ia/", "inferen"],
    docs: ["docs/arquitectura/servicio-ia.md", "docs/agents/seguridad.md"],
  },
  ocr: {
    terms: ["ocr/", "ocr"],
    docs: ["docs/adr/ADR-020-operativo-sin-ocr.md"],
  },
  tokens: {
    terms: ["token", "theme", "css-var"],
    docs: ["docs/agents/visual.md", "DESIGN.md"],
  },
  storybook: {
    terms: ["storybook", ".stories"],
    docs: ["docs/agents/visual.md", "docs/storybook/integracion-agentes.md"],
  },
  verificacion: {
    terms: ["verificar", "check-iter", "test-perfil", "test-backend"],
    docs: ["docs/agents/verificacion.md", "docs/pruebas/matriz-de-pruebas.md"],
  },
};
function ruta(input: string): string {
  if (
    !input ||
    isAbsolute(input) ||
    input.startsWith("-") ||
    /[\x00-\x1f\x7f]/.test(input) ||
    input.split("/").includes("..")
  )
    throw new Error("Ruta relativa al repositorio requerida");
  return input.replace(/^\.\//, "");
}
export function indexar(root = ROOT): string[] {
  const raw = execFileSync(
    "git",
    [
      "-C",
      root,
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
    ],
    { maxBuffer: 16 * 1024 * 1024, timeout: 5000 },
  ).toString("utf8");
  return [...new Set(raw.split("\0"))]
    .filter((p) => {
      if (
        !p ||
        p.split("/").some((s) => EX.has(s)) ||
        BIN.test(p) ||
        SECRET.test(p) ||
        p.startsWith("docs/referencia/")
      )
        return false;
      try {
        const f = join(root, p);
        return lstatSync(f).isFile() && relative(root, realpathSync(f)) === p;
      } catch {
        return false;
      }
    })
    .sort();
}
function entrada(root: string, p: string) {
  // Solo contar líneas de los pocos archivos seleccionados; no volcar contenido.
  const f = join(root, p);
  const st = lstatSync(f);
  return {
    archivo: p,
    lineas:
      st.size <= 512 * 1024 ? readFileSync(f, "utf8").split("\n").length : null,
  };
}
function puntuacion(p: string, terms: string[]) {
  const lo = p.toLowerCase(),
    base = basename(lo);
  const score = terms.reduce(
    (n, t) => n + (base.includes(t) ? 10 : lo.includes(t) ? 3 : 0),
    0,
  );
  return score === 0
    ? 0
    : score +
        (lo.startsWith("backend/app/") ||
        lo.startsWith("frontend/src/pages/") ||
        lo.startsWith("frontend/src/api/")
          ? 3
          : 0) -
        (lo.includes("/mocks/") ? 2 : 0);
}
export function owner(input: string) {
  const r = ruta(input);
  let capa = "desconocida",
    verificacion =
      "Identifica el ámbito antes de ejecutar; consulta docs/agents/verificacion.md.",
    cierre = "make check";
  const docs = ["docs/agents/verificacion.md"];
  if (r.startsWith("frontend/")) {
    const rel = r.slice("frontend/".length);
    capa = rel.startsWith("src/design-system/")
      ? "frontend/design-system"
      : rel.startsWith("src/pages/")
        ? "frontend/pages"
        : rel.startsWith("src/api/")
          ? "frontend/api"
          : "frontend";
    docs.push("docs/agents/frontend.md");
    if (
      /^(src|scripts|e2e)\/.+\.tsx?$/.test(rel) &&
      rel !== "src/api/schema.d.ts"
    ) {
      verificacion = "cd frontend && bun run check:iter " + shell(rel);
      if (
        capa === "frontend/design-system" ||
        capa === "frontend/pages" ||
        /\.stories\.tsx?$/.test(rel)
      ) {
        docs.push("docs/agents/visual.md");
        cierre = "make check + evidencia visual e historias aplicables";
      }
    } else {
      verificacion =
        "Configuración, estilos, generados o recursos: revisar alcance y ejecutar gates específicos; no pasar al runner TS/TSX.";
    }
    if (capa === "frontend/api") {
      docs.push("docs/agents/seguridad.md");
      cierre =
        "make check + contrato OpenAPI y controles de seguridad aplicables";
    }
  } else if (r.startsWith("backend/")) {
    capa = "backend/app";
    docs.push("docs/agents/backend.md", "docs/agents/seguridad.md");
    verificacion =
      "Desde backend: Ruff sobre archivos propios, mypy app (incremental nativo), pruebas focalizadas. Para DB: scripts/test-backend-isolated.sh tests/<caso>.py desde raíz.";
    cierre = "make check + migraciones, permisos y privacidad aplicables";
  } else if (r.startsWith("ia/") || r.startsWith("ocr/")) {
    capa = r.split("/")[0] + "/app";
    verificacion =
      "Pruebas focalizadas del servicio según su configuración; no modificar inferencia clínica sin alcance aprobado.";
    docs.push("docs/arquitectura/servicio-ia.md", "docs/agents/seguridad.md");
  } else if (r.startsWith("docs/") || r.endsWith(".md")) {
    capa = "docs";
    verificacion =
      "Revisar enlaces, comandos y coherencia con fuentes vigentes; no lanzar suites por cambios exclusivamente documentales.";
    cierre = "Validación documental y CI exigido por el PR";
  } else if (/^(docker|infra\/|compose|contracts\/)/.test(r)) {
    capa = "infra/contrato";
    verificacion =
      "Comprobar configuración y contrato con sus gates específicos, sin desplegar; revisar docs/operacion/README.md.";
    docs.push("docs/agents/seguridad.md");
  }
  return {
    ruta: r,
    capa,
    verificacion,
    cierre,
    docs: [...new Set(docs)],
    alcance: "iteración; no acredita gate final",
  };
}
function shell(s: string) {
  return "'" + s.replace(/'/g, "'\\''") + "'";
}
export function task(area: string, root = ROOT) {
  if (!area.trim() || area.length > 100 || /[\x00-\x1f]/.test(area))
    throw new Error("Área inválida");
  const key = area.toLowerCase();
  const rule = Object.hasOwn(AREAS, key) ? AREAS[key] : undefined;
  const terms = rule?.terms ?? [key];
  const all = indexar(root);
  const ranked = all
    .map((p) => ({ p, score: puntuacion(p, terms) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.localeCompare(b.p));
  const docs = [
    ...new Set([
      "docs/agents/README.md",
      ...(rule?.docs ?? []),
      ...ranked
        .filter((x) => x.p.startsWith("docs/"))
        .slice(0, 3)
        .map((x) => x.p),
    ]),
  ].filter((p) => existsSync(join(root, p)));
  const files = ranked
    .filter(
      (x) =>
        !isTest(x.p) &&
        !x.p.startsWith("docs/") &&
        !x.p.startsWith("openspec/") &&
        /\.(ts|tsx|py|sql|css|json|ya?ml)$/.test(x.p),
    )
    .slice(0, 8);
  const tests = ranked.filter((x) => isTest(x.p)).slice(0, 5);
  return {
    area,
    archivos: files.map((x) => entrada(root, x.p)),
    tests: tests.map((x) => entrada(root, x.p)),
    docs,
    verificacion: files.length
      ? "Usa owner con la ruta que realmente vas a modificar; los candidatos no son un plan de edición."
      : "Amplía búsqueda con grep/CodeGraph según disponibilidad.",
    nota: "Resultados por nombres, no grafo exhaustivo; consulta imports y contratos antes de editar. Pruebas sugeridas, no certificadas.",
  };
}
export function testFor(input: string, root = ROOT) {
  const r = ruta(input);
  const base = basename(r)
    .replace(/\.(py|tsx?|jsx?)$/, "")
    .replace(/^test_/, "");
  const terms = [base.toLowerCase()];
  const tests = indexar(root)
    .filter(isTest)
    .map((p) => ({ p, score: puntuacion(p, terms) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.localeCompare(b.p))
    .slice(0, 12);
  return {
    ruta: r,
    tests: tests.map((x) => entrada(root, x.p)),
    nota: "Coincidencia nominal, no cobertura transitiva; para frontend usa test:afectados.",
  };
}
function main() {
  const args = process.argv.slice(2),
    json = args.includes("--json");
  const [cmd, value, ...extra] = args.filter((a) => a !== "--json");
  if (!cmd || cmd === "--help") {
    console.log(
      "bun scripts/contexto.ts task <área> | owner <ruta> | test <ruta> [--json]",
    );
    return;
  }
  if (!value || extra.length)
    throw new Error("Indica un área o ruta; consulta --help.");
  const result =
    cmd === "task"
      ? task(value)
      : cmd === "owner"
        ? owner(value)
        : cmd === "test"
          ? testFor(value)
          : null;
  if (!result) throw new Error("Subcomando desconocido");
  // JSON compacto también por defecto: apto para consumo de agentes.
  console.log(JSON.stringify(result, null, json ? 2 : undefined));
}
if (import.meta.main) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 2;
  }
}
