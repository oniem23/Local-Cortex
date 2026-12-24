import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";

let server, browser, baseURL;
before(async () => {
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL("../..", import.meta.url)),
    plugins: [react()],
    optimizeDeps: { entries: ["tests/browser/fixtures/*.html"] },
    server: { host: "127.0.0.1", port: 0 },
    logLevel: "error",
  });
  try {
    await server.listen();
    baseURL = `http://127.0.0.1:${server.httpServer.address().port}`;
    browser = await chromium.launch({
      headless: true,
      ...(process.env.BROWSER_EXECUTABLE_PATH
        ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
        : { channel: process.env.BROWSER_CHANNEL || "chrome" }),
    });
  } catch (error) {
    await server.close();
    throw new Error(
      "Browser tests require Chrome, BROWSER_EXECUTABLE_PATH, or installed Chromium (see docs/TESTING.md).",
      { cause: error },
    );
  }
});
after(async () => {
  await browser?.close();
  await server?.close();
});

/** Actual React/Vite modules, a fresh browser context per case, no component stubs. */
export function browserTest(name, run) {
  for (const width of [1200, 390])
    for (const theme of ["dark", "light"]) {
      test(`${name} (${width}px, ${theme})`, { timeout: 45000 }, async () => {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await context.newPage();
        page.setDefaultTimeout(7000);
        await page.addInitScript((theme) => {
          localStorage.setItem("localcortex_simple_theme", theme);
          document.addEventListener(
            "DOMContentLoaded",
            () => document.body.classList.add(`theme-${theme}`),
            { once: true },
          );
        }, theme);
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        try {
          await run({ page, baseURL, width, theme });
          assert.deepEqual(errors, [], "Uncaught browser errors");
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
            false,
            "Horizontal document overflow",
          );
        } finally {
          await context.close();
        }
      });
    }
}
