import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { preprocessCSS, resolveConfig } from "vite";

const root = fileURLToPath(new URL("../..", import.meta.url));
const source = path.join(root, "react/src");
const files = (pattern) =>
  globSync(pattern, { cwd: source }).map((file) => path.join(source, file));

test("React imports only its document styles globally and owns component styles in modules", () => {
  const globalImports = [];
  for (const file of files("**/*.{ts,tsx,css}")) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /(?:\.\.\/)+frontend\/css\//, file);
    if (file.endsWith(".css")) {
      assert.doesNotMatch(text, /@import\b/, file);
      continue;
    }
    for (const match of text.matchAll(/(?:import\s+|from\s+)["']([^"']+\.css)["']/g)) {
      if (!match[1].endsWith(".module.css")) {
        assert.equal(file, path.join(source, "main.tsx"));
        globalImports.push(match[1]);
      }
    }
  }
  assert.deepEqual(globalImports.sort(), ["./styles/base.css", "./styles/tokens.css"]);
  assert.deepEqual(
    files("**/*.css")
      .filter((file) => !file.endsWith(".module.css"))
      .map((file) => path.relative(source, file))
      .sort(),
    ["styles/base.css", "styles/tokens.css"],
  );
});

test("CSS module exports resolve every literal component class reference", async () => {
  const config = await resolveConfig({ configFile: false }, "build");
  const exports = new Map();
  for (const file of files("**/*.module.css")) {
    const text = readFileSync(file, "utf8");
    // Only the document theme and stable host IDs may cross module boundaries.
    for (const match of text.matchAll(/:global\(([^)]+)\)/g)) {
      assert.match(match[1].trim(), /^(?:body\.theme-light|\.theme-light|#[\w-]+)$/, file);
    }
    const keyframes = new Set(
      [...text.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]),
    );
    for (const match of text.matchAll(/animation:\s*([\w-]+)/g)) {
      if (match[1] !== "none")
        assert.ok(keyframes.has(match[1]), `${file}: animation ${match[1]} has no owned keyframes`);
    }
    const result = await preprocessCSS(text, file, config);
    exports.set(file, result.modules);
  }
  for (const file of files("**/*.tsx")) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/import (\w+) from "([^"\n]+\.module\.css)"/g)) {
      const [, alias, relative] = match;
      assert.doesNotMatch(
        text,
        new RegExp(`\\b${alias}\\[\\w+\\[`),
        `${file}: CSS module lookup cannot use another module's hashed class as a key`,
      );
      const module = exports.get(path.resolve(path.dirname(file), relative));
      assert.ok(module, `${file}: missing module ${relative}`);
      const references = new RegExp(
        `\\b${alias}(?:\\["([^"\\n]+)"\\]|\\.([a-zA-Z_$][\\w$]*))`,
        "g",
      );
      for (const reference of text.matchAll(references)) {
        const key = reference[1] || reference[2];
        assert.ok(Object.hasOwn(module, key), `${file}: missing ${alias}[${key}] in ${relative}`);
      }
    }
  }
});

// Portals have no feature host ancestor; only document theme may cross this boundary.
test("Select styling owns its geometry and uses only explicit density and document theme", () => {
  const css = readFileSync(path.join(source, "components/Select.module.css"), "utf8");
  for (const match of css.matchAll(/:global\(([^)]+)\)/g)) assert.equal(match[1], ".theme-light");
  assert.doesNotMatch(css, /:global\(#[\w-]+|\[data-(?!active)[\w-]+/g);
});
