// Explicit allowlist: never serialize request/response bodies, prompts or Error.message.
const tag = (v: unknown) =>
  typeof v === "string" && /^[a-zA-Z0-9_.:/-]{1,160}$/.test(v) ? v : null;
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const mode = (v: unknown) => (typeof v === "boolean" ? v : tag(v));
export interface DiagnosticContext {
  profile_id?: unknown;
  session_id?: unknown;
  task_id?: unknown;
  model?: unknown;
  thinking?: unknown;
  output_tokens?: unknown;
  thinking_tokens?: unknown;
  embedding_status?: unknown;
  embedding_provider?: unknown;
  embedding_model?: unknown;
  rag_context_enabled?: unknown;
}
export interface DiagnosticData {
  result?: unknown;
  task?: unknown;
  error?: unknown;
  code?: unknown;
  native_thinking?: unknown;
  reasoning_present?: unknown;
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
export function runtimeDiagnostic(
  event: string,
  context: DiagnosticContext = {},
  data: DiagnosticData = {},
) {
  const result = record(data.result);
  const task = record(data.task);
  const completion = record(task.result || task);
  const settings = record(task.used_settings);
  const planner = record(result.planner);
  const semantic = record(result.semantic);
  const error = record(data.error);
  const detail = record(record(error.payload).detail);
  const code = tag(data.code || error.code || detail?.code || task.error_code);
  const safeBudgetMessages = new Map([
    ["Thinking budget exhausted before the model produced a final answer.", "before_final_answer"],
    ["The model response reached its token limit before completion.", "incomplete_answer"],
  ]);
  const budgetStage =
    code === "chat_final_answer_incomplete"
      ? safeBudgetMessages.get(
          typeof (task.message || error.message) === "string"
            ? ((task.message || error.message) as string)
            : "",
        ) || null
      : null;
  const done =
    tag(detail?.done_reason || completion.done_reason) || (budgetStage ? "length" : null);
  const resultLimits = record(result.limits);
  const limits = {
    top_k: count(resultLimits.top_k),
    max_context_chars: count(resultLimits.max_context_chars),
    indexed_chunks: count(resultLimits.indexed_chunks),
    max_topics: count(resultLimits.max_topics),
    max_candidates_per_query: count(resultLimits.max_candidates_per_query),
    max_retrieval_queries: count(resultLimits.max_retrieval_queries),
    retrieval_queries: count(resultLimits.retrieval_queries),
  };
  return {
    schema_version: 1,
    timestamp: new Date().toISOString(),
    event: tag(event),
    profile_id: count(context.profile_id),
    session_id: tag(result.session_id || context.session_id),
    task_id: tag(task.id || task.task_id || context.task_id),
    model: tag(task.model_name || context.model),
    requested_thinking: mode(context.thinking),
    effective_thinking: mode(settings.ollama_think),
    native_thinking: mode(data.native_thinking),
    reasoning_present: typeof data.reasoning_present === "boolean" ? data.reasoning_present : null,
    configured_budgets: {
      output_tokens: count(settings.output_tokens ?? context.output_tokens),
      thinking_tokens: count(settings.thinking_tokens ?? context.thinking_tokens),
      provider_num_predict: count(settings.provider_num_predict),
      timeout_seconds: count(task.timeout_seconds),
    },
    completion: {
      state: tag(task.state),
      done_reason: done,
      eval_count: count(completion.eval_count),
      budget_failure_stage: budgetStage,
      token_budget_exhausted: done === "length" ? true : done === "stop" ? false : null,
    },
    error: { code, type: tag(error.name), http_status: count(error.status) },
    planner: {
      status: tag(planner.status),
      model: tag(planner.model),
      reason: tag(planner.reason),
    },
    embedding: {
      status: tag(semantic.status || context.embedding_status),
      provider: tag(semantic.provider || context.embedding_provider),
      model: tag(semantic.model || context.embedding_model),
    },
    rag_context_enabled:
      typeof context.rag_context_enabled === "boolean" ? context.rag_context_enabled : null,
    chat_retrieval: {
      status: tag(settings.rag_evidence_status),
      strategy: tag(settings.rag_retrieval_strategy),
      chunks_used: count(settings.rag_chunks_used),
      context_chars: count(settings.rag_context_chars),
    },
    strategy: tag(record(result.limits).strategy),
    result_count: Array.isArray(result.results) ? result.results.length : null,
    warning_count: Array.isArray(result.warnings) ? result.warnings.length : null,
    limits,
  };
}
export type RuntimeDiagnostic = ReturnType<typeof runtimeDiagnostic>;
export type DiagnosticLevel = "info" | "warn" | "error";
export type DiagnosticLogger = Pick<Console, DiagnosticLevel>;
export function emitRuntimeDiagnostic(
  event: string,
  context: DiagnosticContext = {},
  data: DiagnosticData = {},
  level: DiagnosticLevel = "info",
  logger: DiagnosticLogger = console,
): RuntimeDiagnostic {
  const record = runtimeDiagnostic(event, context, data);
  // Diagnostics are observational: an unavailable/replaced console must never
  // turn a successful search into a failed request or interrupt stream cleanup.
  try {
    logger[level](`[localCortex diagnostics] ${event}\n${JSON.stringify(record, null, 2)}`);
  } catch {
    /* console unavailable */
  }
  return record;
}
