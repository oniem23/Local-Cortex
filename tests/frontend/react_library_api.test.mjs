import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseSync } from "vite";
const root = fileURLToPath(new URL("../..", import.meta.url));
const components = path.join(root, "react/src/components");
const read = (file) => readFileSync(file, "utf8");
function ast(file) {
  const result = parseSync(file, read(file));
  assert.deepEqual(result.errors, []);
  return result.program.body;
}
const declarations = ast(path.join(components, "index.ts"));
const modules = new Set(declarations.map((node) => node.source?.value));

test("Public UI entry exports only explicit sibling primitives and documented runtime API", () => {
  const runtime = [];
  for (const node of declarations) {
    assert.equal(node.type, "ExportNamedDeclaration");
    assert.match(node.source.value, /^\.\/[A-Z][A-Za-z]+$/);
    for (const specifier of node.specifiers)
      if (node.exportKind !== "type" && specifier.exportKind !== "type")
        runtime.push(specifier.exported.name);
  }
  assert.deepEqual(
    runtime.sort(),
    [
      "Button",
      "Checkbox",
      "FilePicker",
      "Select",
      "SidebarPanel",
      "Switch",
      "TabPanel",
      "Tabs",
      "ToastStack",
      "WindowShell",
      "useToasts",
    ].sort(),
  );
  const catalogue = read(path.join(components, "README.md"));
  for (const name of runtime)
    assert(catalogue.includes("`" + name + "`"), `Missing catalogue entry: ${name}`);
});

test("Library uses sibling leaves internally; consumers use the public entry or exported leaves", () => {
  for (const relative of globSync("**/*.{ts,tsx}", { cwd: path.join(root, "react/src") })) {
    const file = path.join(root, "react/src", relative),
      inside = file.startsWith(components + path.sep);
    for (const node of ast(file)) {
      if (node.type !== "ImportDeclaration") continue;
      const specifier = node.source.value;
      if (inside) {
        assert(
          ![".", "./index", "../components", "../components/index"].includes(specifier),
          `${relative}: library self-barrel cycle`,
        );
        assert(
          !specifier.includes("/features/") || specifier.endsWith(".module.css"),
          `${relative}: feature implementation imported into library`,
        );
        continue;
      }
      if (!specifier.includes("components/")) continue;
      const leaf = specifier.slice(specifier.lastIndexOf("components/") + "components/".length);
      if (leaf.endsWith(".module.css")) continue; // Explicit existing layout styles, not runtime API.
      if (leaf === "Sidebar") continue; // App-specific composition is deliberately not public.
      assert(modules.has("./" + leaf), `${relative}: private UI implementation imported (${leaf})`);
    }
  }
});
