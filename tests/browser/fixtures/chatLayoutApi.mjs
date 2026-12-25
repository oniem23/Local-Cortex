import { applicationApi } from "./applicationApi.mjs";

// Synthetic stress content only; all requests stay in Playwright's HTTP fixture.
export const longTitle = `Synthetic extended model ${"контекст рассуждения ".repeat(12)}`;
export const longToken = "synthetic_".repeat(35);
export async function chatLayoutApi(page) {
  const api = await applicationApi(page);
  const models = Array.from({ length: 18 }, (_, index) => ({
    name: index === 0 ? "synthetic-model" : `synthetic-catalog-${index}`,
    title: `${longTitle} ${index}`,
    description: `Synthetic description ${longToken}`,
    category: "default_chat",
  }));
  await page.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/models")
      return route.fulfill({ json: { installed: [models[0]], catalog: models, downloads: [] } });
    if (path === "/sessions")
      return route.fulfill({
        json: {
          sessions: [
            {
              id: "synthetic-session",
              title: `Synthetic session ${longToken}`,
              model_name: "synthetic-model",
            },
          ],
        },
      });
    if (path === "/sessions/synthetic-session/messages")
      return route.fulfill({
        json: {
          messages: Array.from({ length: 16 }, (_, index) => ({
            id: 8000 + index,
            role: index % 2 ? "assistant" : "user",
            content:
              index === 15
                ? `Synthetic rich response\n\n${longToken}\n\n\`\`\`js\nconst synthetic = "${longToken}";\n\`\`\`\n\n| Synthetic column | Second column |\n| --- | --- |\n| ${longToken} | ${longToken} |`
                : `Synthetic message ${index} ${"Long synthetic paragraph for scroll containment. ".repeat(15)}`,
          })),
        },
      });
    return route.fallback();
  });
  return api;
}
