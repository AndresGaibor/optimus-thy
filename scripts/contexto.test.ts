import { test, expect } from "bun:test";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { owner, indexar, task, testFor } from "./contexto";
test("distingue iteración, cierre y configuración", () => {
  expect(
    owner("frontend/src/pages/medico/PacientesPage.tsx").verificacion,
  ).toContain("check:iter");
  expect(owner("frontend/src/pages/medico/PacientesPage.tsx").cierre).toContain(
    "make check",
  );
  expect(owner("frontend/src/api/schema.d.ts").verificacion).not.toContain(
    "check:iter",
  );
  expect(owner("backend/app/api/pacientes.py").verificacion).toContain(
    "test-backend-isolated",
  );
  expect(owner("docs/README.md").verificacion).toContain("no lanzar suites");
  expect(() => owner("../escape.ts")).toThrow();
  expect(() => owner("/tmp/escape.ts")).toThrow();
});
test("índice incluye archivos nuevos, excluye caché, secretos, referencias y enlaces", () => {
  const root = mkdtempSync(join(tmpdir(), "optimus-context-"));
  try {
    execFileSync("git", ["-C", root, "init", "-q"]);
    for (const p of [
      "frontend/src/pacientes.ts",
      "frontend/src/pacientes.test.ts",
      "docs/referencia/pacientes.md",
      ".cache/pacientes.ts",
      ".env",
      "docs/agents/README.md",
    ]) {
      const file = join(root, p);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, "synthetic\n");
    }
    symlinkSync(
      join(root, ".env"),
      join(root, "frontend/src/paciente-link.ts"),
    );
    expect(indexar(root)).toEqual([
      "docs/agents/README.md",
      "frontend/src/pacientes.test.ts",
      "frontend/src/pacientes.ts",
    ]);
    expect(task("pacientes", root).archivos.map((x) => x.archivo)).toEqual([
      "frontend/src/pacientes.ts",
    ]);
    expect(testFor("frontend/src/pacientes.ts", root).tests).toHaveLength(1);
    expect(task("sin-coincidencias", root).archivos).toEqual([]);
    expect(testFor("frontend/src/no-coincide.ts", root).tests).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
