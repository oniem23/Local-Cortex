import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { chatLayoutApi } from "./fixtures/chatLayoutApi.mjs";

async function open(page, baseURL) {
  const api = await chatLayoutApi(page);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic rich response", { exact: true }).waitFor();
  await page.waitForFunction(
    () => !document.querySelector('textarea[aria-label="Сообщение"]')?.disabled,
  );
  return api;
}
async function contained(locator, width, minimumHeight = 32) {
  const box = await locator.boundingBox();
  assert(box, "Control has geometry");
  assert(
    box.x >= -1 && box.x + box.width <= width + 1,
    `Control fits viewport: ${JSON.stringify(box)}`,
  );
  assert(box.height >= minimumHeight && box.height <= 180, `Usable control height: ${box.height}`);
  assert(box.width >= 32, "Control has usable width");
  return box;
}
async function noOverflow(page) {
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    "No horizontal page overflow",
  );
}

browserTest(
  "App long chat content stays inside message scroller and composer",
  async ({ page, baseURL, width }) => {
    const api = await open(page, baseURL);
    const messages = page.getByRole("region", { name: "Сообщения чата", exact: true });
    const dimensions = await messages.evaluate((element) => ({
      height: element.clientHeight,
      scroll: element.scrollHeight,
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      overflow: getComputedStyle(element).overflowY,
    }));
    assert(
      dimensions.height > 100 && dimensions.height < 900,
      "Messages use a bounded vertical region",
    );
    assert(dimensions.scroll > dimensions.height * 2, "Fixture exercises a long scrolling history");
    assert.match(dimensions.overflow, /auto|scroll/);
    assert(
      dimensions.scrollWidth <= dimensions.width + 1,
      "Rich content does not widen message scroller",
    );
    const composer = page.getByRole("textbox", { name: "Сообщение", exact: true });
    const before = await contained(composer, width, 40);
    await contained(page.getByRole("button", { name: "Отправить", exact: true }), width, 40);
    await contained(page.getByRole("combobox", { name: "Модель чата", exact: true }), width, 32);
    for (const selector of ["pre"]) {
      const content = messages.locator(selector).first();
      assert.equal(await content.count(), 1, `${selector} is rendered from rich text`);
      assert(
        await content.evaluate((element) => {
          let current = element;
          while (current && current.getAttribute("aria-label") !== "Сообщения чата") {
            if (
              current.scrollWidth > current.clientWidth + 1 &&
              /auto|scroll/.test(getComputedStyle(current).overflowX)
            )
              return true;
            current = current.parentElement;
          }
          return element.scrollWidth <= element.clientWidth + 1;
        }),
        `${selector} contains its wide content`,
      );
    }
    // Pipe-table syntax is intentionally plain text in the current formatter.
    assert(await messages.getByText(/Synthetic column/).count());
    await messages.hover();
    await page.mouse.wheel(0, -1800);
    await page.waitForFunction(() => {
      const el = document.querySelector('[aria-label="Сообщения чата"]');
      return el.scrollTop < el.scrollHeight - el.clientHeight - 100;
    });
    await contained(
      page.getByRole("button", { name: "Перейти к последнему сообщению" }),
      width,
      36,
    );
    const after = await composer.boundingBox();
    assert(Math.abs(before.y - after.y) < 1, "History scrolling leaves composer in place");
    await page.getByRole("button", { name: "Перейти к последнему сообщению" }).click();
    await noOverflow(page);
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "App model catalog long entries fit settings viewport and keep actions usable",
  async ({ page, baseURL, width }) => {
    const api = await open(page, baseURL);
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).first().click();
    const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
    await settings.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    await settings.locator("#chatLibraryToggle").click();
    const panel = settings.locator("#chatLibraryPanel");
    await panel.locator("article").last().waitFor();
    assert.equal(await panel.locator("article").count(), 18);
    await contained(settings.getByRole("combobox", { name: "LLM модель", exact: true }), width, 32);
    const scrollRegion = await panel.evaluate((element) => {
      let current = element.parentElement;
      while (current && current.getAttribute("role") !== "dialog") {
        if (
          /auto|scroll/.test(getComputedStyle(current).overflowY) &&
          current.scrollHeight > current.clientHeight + 1
        )
          return { height: current.clientHeight, scroll: current.scrollHeight };
        current = current.parentElement;
      }
      return null;
    });
    assert(
      scrollRegion && scrollRegion.height > 100 && scrollRegion.height < 900,
      "Long catalog scrolls inside bounded settings content",
    );
    for (const row of await panel.locator("article").all()) {
      await row.scrollIntoViewIfNeeded();
      const box = await row.boundingBox();
      assert(box.x >= -1 && box.x + box.width <= width + 1, "Catalog row fits viewport");
      for (const button of await row.getByRole("button").all()) await contained(button, width, 32);
    }
    await noOverflow(page);
    assert.deepEqual(api.unexpected, []);
  },
);
