import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";
import { parseSync } from "vite";

const root = fileURLToPath(new URL("../..", import.meta.url));
const shared = [
  "frontend/js/chat_model_catalog.mjs",
  "frontend/js/markdown.mjs",
  "frontend/js/ollama_install.mjs",
  "frontend/js/runtime_diagnostics.mjs",
];
const relative = (file) => path.relative(root, file).split(path.sep).join("/");
function dependencies(file) {
  const parsed = parseSync(file, readFileSync(file, "utf8"));
  assert.deepEqual(parsed.errors, [], `${relative(file)}: import graph must parse`);
  const imports = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (
      ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(node.type) &&
      node.source
    ) {
      assert.equal(typeof node.source.value, "string", file);
      imports.push(node.source.value);
    }
    if (node.type === "ImportExpression") {
      assert.equal(
        node.source.type,
        "Literal",
        `${file}: runtime import needs an explicit boundary`,
      );
      assert.equal(typeof node.source.value, "string", file);
      imports.push(node.source.value);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  }
  visit(parsed.program);
  return imports;
}
function resolve(from, specifier) {
  const base = path.resolve(path.dirname(from), specifier);
  const candidate = [
    base,
    ...[".ts", ".tsx", ".js", ".mjs", "/index.ts", "/index.tsx"].map((ext) => base + ext),
  ].find((file) => existsSync(file) && statSync(file).isFile());
  assert(candidate, `${relative(from)}: cannot resolve ${specifier}`);
  return candidate;
}

test("React entry's complete local import graph crosses frontend only through approved shared helpers", () => {
  const visited = new Set(),
    external = new Set();
  function walk(file) {
    if (visited.has(file)) return;
    visited.add(file);
    const name = relative(file);
    if (!name.startsWith("react/src/")) {
      external.add(name);
      assert(
        shared.includes(name),
        `React must not bootstrap legacy controllers or styles: ${name}`,
      );
    }
    if (!/\.[cm]?[jt]sx?$/.test(file)) return;
    for (const specifier of dependencies(file)) {
      if (specifier.startsWith(".")) walk(resolve(file, specifier));
      else assert(!specifier.startsWith("/"), `${name}: unexpected absolute local import`);
    }
  }
  walk(path.join(root, "react/src/main.tsx"));
  assert.deepEqual([...external].sort(), [...shared].sort());
});

test("Shared helpers import and execute without DOM bootstrap or browser globals", async () => {
  const previous = new Map();
  for (const key of ["document", "window"]) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      get() {
        throw new Error(`Shared helper attempted browser bootstrap: ${key}`);
      },
    });
  }
  try {
    const [catalog, markdown, install, diagnostics] = await Promise.all(
      shared.map((file) => import(pathToFileURL(path.join(root, file)).href)),
    );
    assert.deepEqual(
      catalog
        .buildSelectableChatModels([], [], [{ name: "synthetic-chat" }])
        .map((item) => item.name),
      ["synthetic-chat"],
    );
    const html = markdown.formatRichMessage("**Synthetic** <script>synthetic</script>");
    assert.match(html, /<strong>Synthetic<\/strong>/);
    assert(!html.includes("<script>"));
    assert.deepEqual(install.parseOllamaInstallInput("synthetic-model"), {
      model: "synthetic-model",
      ignoredRun: false,
    });
    const record = diagnostics.runtimeDiagnostic("synthetic.event", {}, {});
    assert.equal(record.event, "synthetic.event");
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
