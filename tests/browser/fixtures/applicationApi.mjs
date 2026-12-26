// HTTP-only synthetic backend for the actual React application. No database or model runtime.
export async function applicationApi(page, options = {}) {
  const profile = {
    id: 7001,
    name: "Synthetic Alpha",
    system_prompt: "Synthetic saved prompt",
    preferences: { settings: { streaming_enabled: true }, chat: {}, asr: {}, tts: {} },
  };
  const profiles = options.profiles ?? [profile];
  const failures = new Map();
  const calls = [];
  const unexpected = [];
  const holds = new Map();
  await page.addInitScript(() =>
    sessionStorage.setItem("localcortex_admin_token", "synthetic-browser-token"),
  );
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (!["fetch", "xhr"].includes(request.resourceType())) return route.continue();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const body = request.postData() ? request.postDataJSON() : undefined;
    calls.push({ path, method, body });
    const hold = holds.get(`${method} ${path}`);
    if (hold) {
      holds.delete(`${method} ${path}`);
      hold.enter();
      await hold.promise;
    }
    const failure = failures.get(`${method} ${path}`);
    if (failure) {
      failures.delete(`${method} ${path}`);
      return route.fulfill({ status: 500, json: { detail: failure } });
    }
    const reply = (json) => route.fulfill({ json });
    if (path === "/profiles" && method === "GET") return reply({ profiles });
    const target = profiles.find(
      (item) => path === `/profiles/${item.id}/preferences` || path === `/profiles/${item.id}`,
    );
    if (target && path.endsWith("/preferences") && method === "PATCH") {
      for (const [group, values] of Object.entries(body))
        Object.assign((target.preferences[group] ??= {}), values);
      return reply(target);
    }
    if (target && method === "PATCH") {
      Object.assign(target, body);
      return reply(target);
    }
    if (path === "/models")
      return reply({
        installed: options.models ?? [{ name: "synthetic-model", title: "Synthetic model" }],
        catalog: [],
        downloads: [],
      });
    if (path === "/sessions/synthetic-session" && method === "PATCH")
      return reply({ id: "synthetic-session", ...body });
    if (path === "/sessions")
      return reply({
        sessions: [
          { id: "synthetic-session", title: "Synthetic session", model_name: "synthetic-model" },
        ],
      });
    if (path === "/sessions/synthetic-session/messages")
      return reply({ messages: [{ id: 7002, role: "assistant", content: "Synthetic response" }] });
    if (path === "/chat/tasks" && method === "POST")
      return route.fulfill({ status: 400, json: { detail: "Synthetic submission observed" } });
    const responses = {
      "/analytics/usage": { totals: { requests: 0 } },
      "/health": { status: "ok" },
      "/chat/attachments": { attachments: [] },
      "/transcripts": { transcripts: [] },
      "/model_settings": { overrides: {}, effective: { temperature: 0.5, max_tokens: 512 } },
      "/model_settings/reset_to_defaults": {
        defaults: { temperature: 0.5 },
        overrides: {},
        effective: { temperature: 0.5, max_tokens: 512 },
      },
      "/whisper/models": { items: [], downloads: [] },
      "/tts/models": { items: [], downloads: [] },
      "/tts/voice-library": { items: [] },
      "/tts/voices": { items: [] },
      "/tts/voice-library/downloads": { items: [] },
      "/plugins": { plugins: [], invalid_plugins: [] },
      "/mcp/actions": { actions: [] },
      "/mcp/servers": { servers: [] },
      "/rag/status": { file_count: 0, contexts: [], stats: {} },
      "/rag/embedding-setup": {},
      "/chat/attachments/cache": { count: 0, total_bytes: 0 },
      "/model-transfer/uploads": { file_count: 0, total_size: 0 },
      "/storage/paths": { paths: { base: "" } },
      "/model-transfer/export-preview": {
        models: options.exportModels ?? [
          { id: "synthetic-a", title: "Synthetic A", selectable: true },
          { id: "synthetic-b", title: "Synthetic B", selectable: true },
          {
            id: "synthetic-unavailable",
            title: "Synthetic unavailable",
            selectable: false,
            reason: "Synthetic fixture",
          },
        ],
        total_unique_size: 0,
      },
      "/model-transfer/exports": { status: "completed" },
    };
    if (Object.hasOwn(responses, path)) return reply(responses[path]);
    unexpected.push(`${method} ${path}`);
    return route.fulfill({ status: 501, json: { detail: "Unspecified synthetic API endpoint" } });
  });
  return {
    calls,
    unexpected,
    failNext(method, path, message) {
      failures.set(`${method} ${path}`, message);
    },
    holdNext(method, path) {
      let release, enter;
      const promise = new Promise((resolve) => {
        release = resolve;
      });
      const entered = new Promise((resolve) => {
        enter = resolve;
      });
      holds.set(`${method} ${path}`, { promise, enter });
      return { entered, release };
    },
  };
}
