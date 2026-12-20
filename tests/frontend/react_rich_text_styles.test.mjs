import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { preprocessCSS, resolveConfig, transformWithOxc } from "vite";

const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;

test("React Markdown scopes generated classes while preserving escaped content and code copying", async () => {
  const stylesheet = new URL("../../react/src/shared/RichText.module.css", import.meta.url);
  const config = await resolveConfig({ configFile: false }, "build");
  const css = await preprocessCSS(
    await readFile(stylesheet, "utf8"),
    fileURLToPath(stylesheet),
    config,
  );
  const source = (
    await transformWithOxc(
      await readFile(new URL("../../react/src/shared/richText.ts", import.meta.url), "utf8"),
      "richText.ts",
    )
  ).code;
  const { formatRichMessage } = await import(
    data(
      source
        .replace(
          'from "../../../frontend/js/markdown.mjs"',
          `from ${JSON.stringify(new URL("../../frontend/js/markdown.mjs", import.meta.url).href)}`,
        )
        .replace(
          'from "./RichText.module.css"',
          `from ${JSON.stringify(data(`export default ${JSON.stringify(css.modules)}`))}`,
        ),
    )
  );
  const blocks = [];
  const code = '<span class="synthetic-untrusted">text</span>';
  const html = formatRichMessage(
    `# Synthetic heading\n\n- First\n- Second\n\n\`\`\`html\n${code}\n\`\`\``,
    {
      registerCodeBlock: (value) => blocks.push(value) - 1,
    },
  );
  assert.deepEqual(blocks, [code]);
  assert.ok(html.includes(css.modules["message-md-heading"]));
  assert.ok(html.includes(css.modules["message-md-list"]));
  assert.ok(html.includes(css.modules["message-md-codeblock__copy"]));
  assert.match(html, /data-code-copy-index="0"/);
  assert.match(html, /&lt;span/);
  assert.doesNotMatch(html, /<span class="synthetic-untrusted"/);
  const exported = new Set(Object.values(css.modules));
  for (const match of html.matchAll(/class="([^"]+)"/g)) {
    for (const name of match[1].split(/\s+/)) assert.ok(exported.has(name), name);
  }
});
