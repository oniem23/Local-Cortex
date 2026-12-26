import { applicationApi } from "./applicationApi.mjs";

// Synthetic HTTP/SSE only. All application components and EventSource are real.
export async function chatLifecycleApi(
  page,
  { brokenEvents = false, failAcceptedHistory = false, replayEvents = false } = {},
) {
  const base = await applicationApi(page);
  const calls = [];
  const profiles = [7001, 7003].map((id, i) => ({
    id,
    name: `Synthetic ${i ? "Beta" : "Alpha"}`,
    preferences: { settings: { streaming_enabled: true }, chat: {}, asr: {}, tts: {} },
  }));
  const sessionModels = {
    "synthetic-session": "synthetic-model",
    "beta-session": "synthetic-model",
  };
  let task = null;
  let finalText = "";
  let cancelFailures = 0;
  let events = 0;
  let heldPoll = null;
  const initial = { id: 7002, role: "assistant", content: "Synthetic initial history" };
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (!/^(\/models$|\/profiles$|\/sessions(?:\/|$)|\/chat\/tasks)/.test(path))
      return route.fallback();
    const method = request.method();
    const body = request.postData() ? request.postDataJSON() : undefined;
    calls.push({ path, method, body, query: Object.fromEntries(url.searchParams) });
    const reply = (json) => route.fulfill({ json });
    if (path === "/models")
      return reply({
        installed: [
          { name: "synthetic-model", title: "Synthetic model" },
          { name: "synthetic-second", title: "Synthetic second model" },
        ],
        catalog: [],
        downloads: [],
      });
    if (method === "PATCH" && path.startsWith("/sessions/")) {
      sessionModels[path.split("/")[2]] = body.model_name;
      return reply({});
    }
    if (path === "/profiles") return reply({ profiles });
    if (path === "/sessions") {
      const beta = url.searchParams.get("profile_id") === "7003";
      return reply({
        sessions: [
          {
            id: beta ? "beta-session" : "synthetic-session",
            title: beta ? "Beta session" : "Alpha session",
            model_name: sessionModels[beta ? "beta-session" : "synthetic-session"],
          },
        ],
      });
    }
    if (path.endsWith("/messages")) {
      if (task && failAcceptedHistory && !path.includes("beta-session")) {
        failAcceptedHistory = false;
        return route.fulfill({
          status: 503,
          json: { detail: "Synthetic initial task history unavailable" },
        });
      }
      if (path.includes("beta-session"))
        return reply({ messages: [{ ...initial, content: "Synthetic Beta history" }] });
      return reply({
        messages: task
          ? [
              initial,
              { id: 7004, role: "user", content: "Synthetic lifecycle prompt" },
              {
                id: 7005,
                role: "assistant",
                task_id: task.id,
                status: task.state,
                content: finalText,
              },
            ]
          : [initial],
      });
    }
    if (path === "/chat/tasks" && method === "POST") {
      task = {
        id: "synthetic-task",
        profile_id: body.profile_id,
        session_id: body.session_id,
        assistant_message_id: 7005,
        state: "running",
      };
      return reply(task);
    }
    if (path.endsWith("/cancel")) {
      if (cancelFailures-- > 0)
        return route.fulfill({ status: 503, json: { detail: "Synthetic cancel unavailable" } });
      task.state = "cancelled";
      finalText = "Synthetic cancelled history";
      return reply(task);
    }
    if (path.endsWith("/events")) {
      events++;
      if (brokenEvents) return route.abort("failed");
      if (replayEvents) {
        const delta = (sequence, text) =>
          `event: delta\ndata: ${JSON.stringify({ sequence, text })}\n\n`;
        return route.fulfill({
          contentType: "text/event-stream",
          body:
            `retry: ${events === 1 ? 50 : 60000}\n` +
            delta(1, "Synthetic streamed ") +
            (events > 1 ? delta(2, "response") : ""),
        });
      }
      return route.fulfill({
        contentType: "text/event-stream",
        body: 'retry: 60000\nevent: delta\ndata: {"sequence":1,"text":"Synthetic streamed response"}\n\n',
      });
    }
    if (path === "/chat/tasks/synthetic-task") {
      const snapshot = { ...task };
      if (heldPoll) {
        const hold = heldPoll;
        heldPoll = null;
        hold.enter();
        await hold.promise;
        try {
          return await reply(snapshot);
        } finally {
          hold.finish();
        }
      }
      return reply(snapshot);
    }
    return route.fallback();
  });
  return {
    calls,
    unexpected: base.unexpected,
    get events() {
      return events;
    },
    holdNextPoll() {
      let release, enter, finish;
      const promise = new Promise((resolve) => {
        release = resolve;
      });
      const entered = new Promise((resolve) => {
        enter = resolve;
      });
      const completed = new Promise((resolve) => {
        finish = resolve;
      });
      heldPoll = { promise, enter, finish };
      return { release, entered, completed };
    },
    failNextCancel() {
      cancelFailures = 1;
    },
    complete(text = "Synthetic completed history") {
      task.state = "completed";
      finalText = text;
    },
  };
}
