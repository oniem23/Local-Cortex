import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

browserTest(
  "React rich text keeps untrusted HTML inert and copies code through a React action",
  async ({ page, baseURL }) => {
    const api = await applicationApi(page);
    await page.addInitScript(() => {
      window.syntheticCopies = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.syntheticCopies.push(text);
          },
        },
      });
    });
    await page.route("**/sessions/synthetic-session/messages?*", (route) =>
      route.fulfill({
        json: {
          messages: [
            {
              id: 7002,
              role: "assistant",
              content:
                'Synthetic safe rich text\n\n<img src=x onerror="window.syntheticUnsafe=true">\n\n[Unsafe](javascript:alert(1)) [Safe](https://example.com)\n\n```js\nconst synthetic = "<script>";\n```',
            },
          ],
        },
      }),
    );
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    const messages = page.getByRole("region", { name: "Сообщения чата", exact: true });
    await messages.getByText("Synthetic safe rich text", { exact: true }).waitFor();
    assert.equal(await messages.locator("img,script").count(), 0);
    assert.equal(await page.evaluate(() => window.syntheticUnsafe), undefined);
    assert.equal(await messages.getByRole("link", { name: "Unsafe", exact: true }).count(), 0);
    assert.equal(
      await messages.getByRole("link", { name: "Safe", exact: true }).getAttribute("rel"),
      "noopener noreferrer",
    );
    await messages.getByRole("button", { name: "Копировать код", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.syntheticCopies), [
      'const synthetic = "<script>";',
    ]);
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "React code copy failure is visible without unhandled rejection",
  async ({ page, baseURL }) => {
    const api = await applicationApi(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("Synthetic clipboard failure");
          },
        },
      });
      document.execCommand = () => false;
    });
    await page.route("**/sessions/synthetic-session/messages?*", (route) =>
      route.fulfill({
        json: {
          messages: [
            { id: 7002, role: "assistant", content: "```text\nSynthetic copied code\n```" },
          ],
        },
      }),
    );
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByRole("button", { name: "Копировать код", exact: true }).click();
    await page.getByText("Не удалось скопировать код.", { exact: true }).waitFor();
    assert.deepEqual(api.unexpected, []);
  },
);
