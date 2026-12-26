import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";

import { buildSelectableChatModels } from "../../react/src/shared/chatModelCatalog.ts";

test("selectable chat catalog includes installed non-catalog models without duplicating configured entries", () => {
  const models = buildSelectableChatModels(
    [{ id: "qwen2.5:7b-instruct", title: "Qwen 2.5 7B" }],
    [{ id: "qwen3:0.6b" }, { id: "qwen2.5vl:3b" }],
    [
      { id: "catalog-digest", name: "qwen2.5:7b-instruct", capabilities: ["completion"] },
      {
        id: "custom-digest",
        name: "hf.co/example/custom-model:Q4_K_M",
        capabilities: ["completion"],
      },
      { id: "router-digest", name: "qwen3:0.6b", capabilities: ["completion"] },
      { id: "vision-digest", name: "qwen2.5vl:3b", capabilities: ["completion", "vision"] },
    ],
  );

  assert.deepEqual(
    models.map((item) => item.id),
    ["qwen2.5:7b-instruct", "hf.co/example/custom-model:Q4_K_M"],
  );
  assert.equal(models[1].custom_installed, true);
  assert.equal(models[1].title, "hf.co/example/custom-model:Q4_K_M");
  assert.notEqual(models[1].id, "custom-digest");
});

test("embedding-only installed models are not offered as chat models", () => {
  const models = buildSelectableChatModels(
    [],
    [],
    [
      { name: "embeddinggemma:latest", capabilities: ["embedding"] },
      { name: "custom-multitask:latest", capabilities: ["completion", "embedding"] },
      { name: "unknown-capabilities:latest" },
    ],
  );

  assert.deepEqual(
    models.map((item) => item.id),
    ["custom-multitask:latest", "unknown-capabilities:latest"],
  );
});

import { isOllamaModelRef, parseOllamaInstallInput } from "../../react/src/shared/ollamaInstall.ts";

test("accepts a model identifier and a single Ollama pull command", () => {
  assert.equal(parseOllamaInstallInput("qwen2.5:7b-instruct").model, "qwen2.5:7b-instruct");
  assert.equal(parseOllamaInstallInput("ollama pull gpt-oss:20b").model, "gpt-oss:20b");
  assert.equal(
    parseOllamaInstallInput("ollama pull hf.co/user/model:Q4_K_M").model,
    "hf.co/user/model:Q4_K_M",
  );
});

test("accepts the common pull/run snippet but only returns pull model and marks run ignored", () => {
  assert.deepEqual(parseOllamaInstallInput("ollama pull gpt-oss:20b\nollama run gpt-oss:20b"), {
    model: "gpt-oss:20b",
    ignoredRun: true,
  });
});

test("rejects shell syntax, arbitrary commands, extra lines and mismatched run", () => {
  [
    "ollama pull qwen2.5:7b && ollama run qwen2.5:7b",
    "ollama run qwen2.5:7b",
    "ollama pull qwen2.5:7b\nollama run mistral:7b",
    "ollama pull qwen2.5:7b\nollama run qwen2.5:7b\nrm -rf /tmp/example",
    "pip install something",
    "--help",
    "qwen2.5:7b; echo unsafe",
    "ollama pull $(whoami)",
  ].forEach((input) => assert.throws(() => parseOllamaInstallInput(input), input));
});

test("model identifiers are bounded and do not allow whitespace or option prefixes", () => {
  assert.equal(isOllamaModelRef("hf.co/user/model:Q4_K_M"), true);
  assert.equal(isOllamaModelRef("-v"), false);
  assert.equal(isOllamaModelRef(`${"a".repeat(201)}`), false);
  assert.throws(() => parseOllamaInstallInput(`ollama pull ${"a".repeat(201)}`));
});

import {
  runtimeDiagnostic,
  emitRuntimeDiagnostic,
} from "../../react/src/shared/runtimeDiagnostics.ts";
test("diagnostic allowlist excludes private bodies, prompts, warnings and exception text", () => {
  const secret = "PRIVATE_CHAT_TEXT";
  const error = Object.assign(new Error(secret), {
    code: "chat_final_answer_incomplete",
    status: 502,
    payload: {
      detail: {
        code: "chat_final_answer_incomplete",
        message: secret,
        done_reason: "length",
        query: secret,
      },
    },
  });
  const d = runtimeDiagnostic(
    "chat.failed",
    { profile_id: 3, thinking: "auto", output_tokens: 4096, query: secret },
    {
      error,
      result: {
        reply: secret,
        results: [{ content: secret }],
        warnings: [secret],
        semantic: { status: "ready", provider: "ollama", model: "embeddinggemma:latest" },
        planner: { status: "unavailable", reason: "planner_response_incomplete", raw: secret },
      },
    },
  );
  assert.equal(JSON.stringify(d).includes(secret), false);
  assert.equal(d.completion.token_budget_exhausted, true);
  assert.equal(d.error.code, "chat_final_answer_incomplete");
  assert.equal(d.planner.reason, "planner_response_incomplete");
  assert.equal(d.embedding.status, "ready");
  assert.equal(d.requested_thinking, "auto");
  assert.equal(d.native_thinking, null);
});
test("known server budget failures classify stage without inventing separate token counters", () => {
  const d = runtimeDiagnostic(
    "chat.task_terminal",
    {},
    {
      task: {
        state: "failed",
        error_code: "chat_final_answer_incomplete",
        message: "Thinking budget exhausted before the model produced a final answer.",
      },
    },
  );
  assert.equal(d.completion.budget_failure_stage, "before_final_answer");
  assert.equal(d.completion.token_budget_exhausted, true);
  assert.equal(d.completion.eval_count, null);
  assert.equal(
    runtimeDiagnostic("chat.failed", {}, { error: new Error("unknown") }).completion
      .token_budget_exhausted,
    null,
  );
});
test("successful completion preserves actual counts and named thinking settings", () => {
  const d = runtimeDiagnostic(
    "chat.task_terminal",
    { thinking: "medium", thinking_tokens: 8192 },
    {
      task: {
        state: "completed",
        result: { done_reason: "stop", eval_count: 93, reply: "private", reasoning: "private" },
      },
    },
  );
  assert.equal(d.completion.eval_count, 93);
  assert.equal(d.completion.token_budget_exhausted, false);
  assert.equal(d.requested_thinking, "medium");
  assert.equal(d.configured_budgets.thinking_tokens, 8192);
  assert.equal(JSON.stringify(d).includes("private"), false);
});
test("console receives a JSON snapshot rather than a mutable raw response object", () => {
  const lines = [];
  const result = {
    planner: { status: "unavailable", reason: "timeout" },
    semantic: { status: "not_configured" },
    limits: { strategy: "lexical_v1" },
  };
  emitRuntimeDiagnostic("search.degraded", { profile_id: 2 }, { result }, "warn", {
    warn: (line) => lines.push(line),
  });
  result.planner.status = "ready";
  const json = JSON.parse(lines[0].slice(lines[0].indexOf("\n") + 1));
  assert.equal(json.planner.status, "unavailable");
  assert.equal(json.strategy, "lexical_v1");
});

test("effective task settings remain distinct from UI request and omit extra settings", () => {
  const d = runtimeDiagnostic(
    "chat.failed",
    { thinking: "auto", output_tokens: 2048 },
    {
      task: {
        used_settings: {
          ollama_think: "on",
          output_tokens: 4096,
          thinking_tokens: 8192,
          provider_num_predict: 12288,
          system_prompt: "PRIVATE_SETTING",
        },
      },
    },
  );
  assert.equal(d.requested_thinking, "auto");
  assert.equal(d.effective_thinking, "on");
  assert.equal(d.native_thinking, null);
  assert.equal(d.configured_budgets.provider_num_predict, 12288);
  assert.equal(d.configured_budgets.output_tokens, 4096);
  assert.equal(JSON.stringify(d).includes("PRIVATE_SETTING"), false);
});

test("unavailable diagnostic sink cannot break the calling operation", () => {
  const record = emitRuntimeDiagnostic("search.completed", { profile_id: 2 }, {}, "info", {
    info() {
      throw new Error("sink unavailable");
    },
  });
  assert.equal(record.profile_id, 2);
  assert.doesNotThrow(() => emitRuntimeDiagnostic("chat.failed", {}, {}, "error", {}));
});

test("completed search uses server-created session ID without reassigning original profile", () => {
  const d = runtimeDiagnostic(
    "search.completed",
    { profile_id: 2, session_id: null, task_id: "ks-original" },
    { result: { session_id: "created-session" } },
  );
  assert.equal(d.profile_id, 2);
  assert.equal(d.session_id, "created-session");
  assert.equal(d.task_id, "ks-original");
});

test("chat timeout retains runtime deadline and safe retrieval metadata without source text", () => {
  const d = runtimeDiagnostic(
    "chat.task_terminal",
    {},
    {
      task: {
        state: "failed",
        error_code: "chat_task_timeout",
        timeout_seconds: 900,
        used_settings: {
          rag_evidence_status: "partial",
          rag_retrieval_strategy: "hybrid_v2",
          rag_chunks_used: 5,
          rag_context_chars: 4000,
          rag_context: "PRIVATE_SOURCE",
        },
      },
    },
  );
  assert.equal(d.configured_budgets.timeout_seconds, 900);
  assert.equal(d.error.code, "chat_task_timeout");
  assert.equal(d.completion.token_budget_exhausted, null);
  assert.deepEqual(d.chat_retrieval, {
    status: "partial",
    strategy: "hybrid_v2",
    chunks_used: 5,
    context_chars: 4000,
  });
  assert.equal(JSON.stringify(d).includes("PRIVATE_SOURCE"), false);
});

test("typed diagnostics reject malformed nested fields and unsafe numeric/tag values", () => {
  const d = runtimeDiagnostic(
    "unsafe event",
    { profile_id: Infinity, model: "private text" },
    {
      result: { limits: { top_k: -1 }, planner: "unexpected", semantic: null },
      task: { result: 42, used_settings: { output_tokens: NaN } },
      error: { payload: { detail: "unexpected" }, message: "PRIVATE_SYNTHETIC_TEXT" },
    },
  );
  assert.equal(d.event, null);
  assert.equal(d.profile_id, null);
  assert.equal(d.model, null);
  assert.equal(d.limits.top_k, null);
  assert.equal(d.configured_budgets.output_tokens, null);
  assert.equal(JSON.stringify(d).includes("PRIVATE_SYNTHETIC_TEXT"), false);
});

test("typed diagnostic snapshots preserve the legacy allowlist for task and search envelopes", async () => {
  const snapshots = JSON.parse(
    await readFile(new URL("../fixtures/react_diagnostics.json", import.meta.url), "utf8"),
  );
  const cases = [
    {},
    {
      task: {
        id: "task-1",
        model_name: "local:latest",
        state: "completed",
        result: { done_reason: "stop", eval_count: 21 },
        used_settings: { ollama_think: false, output_tokens: 100 },
      },
    },
    {
      task: {
        error_code: "chat_final_answer_incomplete",
        message: "The model response reached its token limit before completion.",
      },
    },
    {
      result: {
        session_id: "session-1",
        limits: { top_k: 4, strategy: "hybrid_v2" },
        results: [{ text: "SYNTHETIC_PRIVATE" }],
        warnings: ["SYNTHETIC_PRIVATE"],
        semantic: { status: "ready", model: "local:latest" },
      },
    },
    {
      error: Object.assign(new Error("SYNTHETIC_PRIVATE"), {
        status: 503,
        payload: { detail: { code: "service_unavailable" } },
      }),
    },
  ];
  for (const [index, data] of cases.entries()) {
    const context = {
      profile_id: 1,
      session_id: "session-0",
      thinking: "auto",
      output_tokens: 200,
    };
    const expected = snapshots[index];
    const { timestamp: _typedTime, ...actual } = runtimeDiagnostic("chat.completed", context, data);
    assert.deepEqual(actual, expected);
  }
});
