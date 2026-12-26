import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { preprocessCSS, resolveConfig, transformWithOxc } from "vite";

const require = createRequire(import.meta.url);
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const stylesheet = new URL("../../react/src/shared/RichText.module.css", import.meta.url);
const config = await resolveConfig({ configFile: false }, "build");
const css = await preprocessCSS(
  await readFile(stylesheet, "utf8"),
  fileURLToPath(stylesheet),
  config,
);
const transform = async (file) =>
  (
    await transformWithOxc(
      await readFile(new URL(`../../react/src/shared/${file}`, import.meta.url), "utf8"),
      file,
      { jsx: { runtime: "automatic" } },
    )
  ).code;
const parserUrl = data(await transform("markdown.ts"));
const clipboardUrl = data(
  'export const copied=[]; export let failure=false;export const fail=()=>failure=true;export const copyText=text=>{copied.push(text);return failure?Promise.reject(new Error("synthetic")):Promise.resolve()}',
);
const source = (await transform("RichText.tsx"))
  .replace('from "./markdown"', `from ${JSON.stringify(parserUrl)}`)
  .replace('from "./clipboard"', `from ${JSON.stringify(clipboardUrl)}`)
  .replace(
    'from "./RichText.module.css"',
    `from ${JSON.stringify(data(`export default ${JSON.stringify(css.modules)}`))}`,
  )
  .replace(
    /from "(react(?:\/jsx-runtime)?)"/g,
    (_, name) => `from ${JSON.stringify(pathToFileURL(require.resolve(name)).href)}`,
  );
const { RichText } = await import(data(source));
const render = (text) => renderToStaticMarkup(createElement(RichText, { text }));
const normalize = (html) =>
  html
    .replace(/\sdata-code-copy-index="[^"]*"/g, "")
    .replace(/&#x27;/g, "&#39;")
    .replace(/<br\s*\/>/g, "<br>")
    .replace(/>\s+</g, "><")
    .replace(/<button type="button" class="([^"]+)"/g, '<button class="$1" type="button"')
    .replace(/ message-md-list--(?:unordered|ordered)/g, "")
    .replace(/<ol start="([^"]+)" class="([^"]+)"/g, '<ol class="$2" start="$1"')
    .trim();
function unscoped(html) {
  for (const [original, scoped] of Object.entries(css.modules))
    html = html.replaceAll(scoped, original);
  return html;
}
test("React rich text preserves the golden dialect and scoped classes without HTML injection", async () => {
  const corpus = JSON.parse(
    await readFile(new URL("../fixtures/react_rich_text.json", import.meta.url), "utf8"),
  );
  for (const { text, html } of corpus)
    assert.equal(normalize(unscoped(render(text))), normalize(html), text);
  const html = render(corpus[0].text);
  for (const match of html.matchAll(/class="([^"]+)"/g))
    for (const name of match[1].split(/\s+/))
      assert.ok(Object.values(css.modules).includes(name), name);
  assert.doesNotMatch(html, /<span class="untrusted"/);
});
test("React rich text rejects links containing credentials", () => {
  const credentials = ["user", "pass"].join(":");
  const address = ["https://", credentials, "@example.invalid"].join("");
  assert.doesNotMatch(render(`[Unsafe](${address})`), /<a\b/);
});
test("React code copy binds exact raw text and reports clipboard rejection", async () => {
  const clipboard = await import(clipboardUrl);
  let errors = 0;
  function find(node) {
    if (!node || typeof node !== "object") return [];
    return [node, ...[node.props?.children].flat(Infinity).flatMap(find)];
  }
  const tree = RichText({ text: "```js\n  synthetic();\n```", onCopyError: () => errors++ });
  const button = tree.flatMap(find).find((node) => node.type === "button");
  assert.ok(button);
  button.props.onClick();
  await Promise.resolve();
  assert.deepEqual(clipboard.copied, ["  synthetic();"]);
  clipboard.fail();
  button.props.onClick();
  await Promise.resolve();
  assert.equal(errors, 1);
});
