import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";

browserTest(
  "Public controls keep native form, ref, selection and keyboard contracts",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/controls.html`);
    const count = (name) => page.getByLabel(name, { exact: true });
    await page.getByRole("button", { name: "Action", exact: true }).click();
    assert.equal(await count("Actions").textContent(), "1");
    assert.equal(await count("Submissions").textContent(), "0");
    await page.getByRole("button", { name: "Focus action ref", exact: true }).click();
    assert.equal(
      await page
        .getByRole("button", { name: "Action", exact: true })
        .evaluate((el) => el === document.activeElement),
      true,
    );
    await page.getByRole("button", { name: "Save form", exact: true }).click();
    assert.equal(await count("Submissions").textContent(), "0");
    await page
      .getByRole("textbox", { name: "Required value", exact: true })
      .fill("Synthetic value");
    await page.getByRole("textbox", { name: "Required value", exact: true }).press("Enter");
    assert.equal(await count("Submissions").textContent(), "1");
    assert(await page.getByRole("button", { name: "Disabled action", exact: true }).isDisabled());
    const all = page.getByRole("checkbox", { name: "Select all", exact: true });
    assert(await all.evaluate((el) => el.indeterminate));
    await all.press("Space");
    assert(await page.getByRole("checkbox", { name: "Item b", exact: true }).isChecked());
    assert.equal(await all.evaluate((el) => el.indeterminate), false);
    await page.getByRole("checkbox", { name: "Item a", exact: true }).press("Space");
    assert(await all.evaluate((el) => el.indeterminate));
    const choice = page.getByRole("combobox", { name: "Choice", exact: true });
    assert(await choice.isDisabled());
    await page.getByRole("switch", { name: "Enable preference", exact: true }).press("Space");
    assert(await choice.isEnabled());
    assert(
      await page.getByRole("checkbox", { name: "Dependent checkbox", exact: true }).isEnabled(),
    );
    await choice.press("ArrowDown");
    await choice.press("Enter");
    assert.equal(await choice.getAttribute("title"), "Beta");
    assert.equal(
      await page.getByLabel("Select event", { exact: true }).textContent(),
      "change:true",
    );
    await choice.click();
    await choice.press("Escape");
    assert.equal(await page.getByRole("listbox").count(), 0);
    const linked = page.getByRole("combobox", { name: "Linked choice", exact: true });
    await linked.click();
    await page.getByRole("listbox", { name: "Linked choice", exact: true }).waitFor();
    await linked.press("Escape");
    const draft = page.getByRole("textbox", { name: "Retained draft", exact: true });
    await draft.fill("Synthetic retained value");
    const first = page.getByRole("tab", { name: "First", exact: true });
    await first.focus();
    await first.press("ArrowRight");
    const last = page.getByRole("tab", { name: "Last", exact: true });
    assert.equal(await last.getAttribute("aria-selected"), "true");
    assert(await last.evaluate((el) => el === document.activeElement));
    await last.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "last-panel");
    await last.focus();
    await last.press("Home");
    assert.equal(await draft.inputValue(), "Synthetic retained value");
  },
);
