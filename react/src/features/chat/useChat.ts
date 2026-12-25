import { buildSelectableChatModels } from "../../../../frontend/js/chat_model_catalog.mjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, errorMessage, request, scopeQuery } from "../../shared/api";
import { logDiagnostic } from "../../shared/diagnostics";
import { readStored, storageKeys, writeStored } from "../../shared/storage";
import type {
  ChatAttachment,
  ChatMessage,
  ChatSession,
  ChatTask,
  ModelEntry,
  Profile,
  Transcript,
} from "../../shared/types";
import { taskUrl, watchTask } from "./taskClient";

const terminal = new Set(["completed", "failed", "error", "cancelled"]);
interface Operation {
  controller: AbortController;
  task: ChatTask | null;
  profileId: number;
  sessionId: string | null;
  cancel: boolean;
  cancelReloading?: boolean;
  pendingMessageId?: string;
}

export function useChat() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [model, setModel] = useState(readStored(storageKeys.model));
  const [modelsDownloading, setModelsDownloading] = useState(false);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const operation = useRef<Operation | null>(null);
  const profileRequest = useRef(0);
  const modelRequest = useRef(0);
  const modelInventoryReady = useRef(false);
  const sessionRequests = useRef(new Map<number, number>());
  const sessionSnapshots = useRef(new Map<number, ChatSession[]>());
  const current = useRef({ profileId, sessionId });
  current.current = { profileId, sessionId };
  const isCurrent = useCallback(
    (p: number | null, s: string | null) =>
      current.current.profileId === p && current.current.sessionId === s,
    [],
  );
  const stopWatching = useCallback(() => {
    operation.current?.controller.abort();
    operation.current = null;
    setBusy(false);
  }, []);

  const refreshProfiles = useCallback(async () => {
    const version = ++profileRequest.current;
    const data = await request<{ profiles: Profile[] }>("/profiles");
    if (version !== profileRequest.current) return;
    setProfiles(data.profiles ?? []);
    setProfileId((previous) => {
      const preferred = previous ?? Number(readStored(storageKeys.profile));
      return (
        data.profiles.find((item) => item.id === preferred)?.id ?? data.profiles[0]?.id ?? null
      );
    });
  }, []);
  const refreshModels = useCallback(async () => {
    const version = ++modelRequest.current;
    const data = await request<{
      installed: ModelEntry[];
      error?: string | null;
      catalog?: ModelEntry[];
      recommended?: ModelEntry[];
      utility?: ModelEntry[];
      vision_catalog?: ModelEntry[];
      downloads?: { state?: string; status?: string }[];
    }>("/models");
    if (version !== modelRequest.current) return;
    if (data.error)
      throw new Error(
        "Не удалось получить список моделей Ollama. Проверьте подключение и обновите список.",
      );
    modelInventoryReady.current = true;
    setModelsDownloading(
      (data.downloads ?? []).some((item) =>
        ["pending", "queued", "running", "paused"].includes(item.state ?? item.status ?? ""),
      ),
    );
    const installed = data.installed ?? [];
    const installedNames = new Set(installed.map((item) => item.name));
    const values = buildSelectableChatModels(
      data.catalog ?? data.recommended ?? [],
      [...(data.utility ?? []), ...(data.vision_catalog ?? [])],
      installed,
    )
      .map((item) => {
        const name = item.name || item.id || "";
        return { ...item, ...installed.find((entry) => entry.name === name), name, id: name };
      })
      .filter((item) => installedNames.has(item.name));
    setModels(values);
    setModel((previous) =>
      previous === "__auto_router__" ||
      previous === "__local_calculator__" ||
      values.some((entry) => entry.name === previous)
        ? previous
        : (values[0]?.name ?? ""),
    );
  }, []);
  const refreshSessions = useCallback(async (p: number) => {
    const version = (sessionRequests.current.get(p) ?? 0) + 1;
    sessionRequests.current.set(p, version);
    const data = await request<{ sessions: ChatSession[] }>(`/sessions?profile_id=${p}`);
    if (sessionRequests.current.get(p) !== version) return sessionSnapshots.current.get(p) ?? [];
    const values = data.sessions ?? [];
    sessionSnapshots.current.set(p, values);
    if (current.current.profileId === p) setSessions(values);
    return values;
  }, []);
  const loadMessages = useCallback(
    async (p: number, s: string, signal?: AbortSignal, expectedOperation?: Operation) => {
      const query = scopeQuery(p, s);
      const [messageData, attachmentData, transcriptData] = await Promise.all([
        request<{ messages: ChatMessage[] }>(
          `/sessions/${encodeURIComponent(s)}/messages?${query}`,
          { signal },
        ),
        request<{ attachments: ChatAttachment[] }>(`/chat/attachments?${query}`, { signal }).catch(
          () => ({ attachments: [] }),
        ),
        request<{ transcripts: Transcript[] }>(`/transcripts?${query}`, { signal }).catch(() => ({
          transcripts: [],
        })),
      ]);
      if (
        isCurrent(p, s) &&
        !signal?.aborted &&
        (!expectedOperation || operation.current === expectedOperation)
      ) {
        setMessages(messageData.messages ?? []);
        setAttachments(attachmentData.attachments ?? []);
        setTranscript(transcriptData.transcripts?.[0] ?? null);
      }
      return messageData.messages ?? [];
    },
    [isCurrent],
  );

  const monitor = useCallback(
    async (task: ChatTask, op: Operation, baseMessages: ChatMessage[] = []) => {
      let baseContent =
        baseMessages.find(
          (message) => message.id === task.assistant_message_id || message.task_id === task.id,
        )?.content ?? "";
      let replayed = "";
      let reasoningReplayed = "";
      let baseReasoning =
        baseMessages.find(
          (message) => message.id === task.assistant_message_id || message.task_id === task.id,
        )?.live_reasoning ?? "";
      return await watchTask(task, op.controller.signal, (update) => {
        if (!isCurrent(op.profileId, task.session_id) || operation.current !== op) return;
        let delta = update.text ?? "";
        let reasoning = update.reasoning_delta ?? "";
        if (delta && baseContent) {
          replayed += delta;
          if (baseContent.startsWith(replayed)) delta = "";
          else if (replayed.startsWith(baseContent)) {
            delta = replayed.slice(baseContent.length);
            baseContent = "";
          } else {
            delta = "";
            baseContent = "";
          }
        }
        if (reasoning && baseReasoning) {
          reasoningReplayed += reasoning;
          if (baseReasoning.startsWith(reasoningReplayed)) reasoning = "";
          else if (reasoningReplayed.startsWith(baseReasoning)) {
            reasoning = reasoningReplayed.slice(baseReasoning.length);
            baseReasoning = "";
          } else {
            reasoning = "";
            baseReasoning = "";
          }
        }
        setMessages((items) => {
          const id = task.assistant_message_id ?? `assistant-${task.id}`;
          const existing = items.find(
            (item) => item.id === id || (item.role === "assistant" && item.task_id === task.id),
          );
          const next: ChatMessage = {
            ...(existing ?? { id, role: "assistant", content: "" }),
            task_id: task.id,
            status: update.status ?? existing?.status ?? "generating",
            content: `${existing?.content ?? ""}${delta}`,
            live_reasoning: `${existing?.live_reasoning ?? ""}${reasoning}`,
            has_reasoning: Boolean(reasoning || existing?.has_reasoning),
            model: update.model ?? existing?.model,
          };
          return existing
            ? items.map((item) => (item === existing ? next : item))
            : [...items, next];
        });
      });
    },
    [isCurrent],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshProfiles().catch((e) => {
      if (!controller.signal.aborted) setError(errorMessage(e));
    });
    void refreshModels().catch((e) => {
      if (!controller.signal.aborted) setError(errorMessage(e));
    });
    const health = () =>
      request("/health", { signal: controller.signal })
        .then(() => setHealthy(true))
        .catch(() => {
          if (!controller.signal.aborted) setHealthy(false);
        });
    void health();
    const interval = setInterval(health, 30000);
    return () => {
      controller.abort();
      clearInterval(interval);
      operation.current?.controller.abort();
    };
  }, [refreshProfiles, refreshModels]);
  useEffect(() => {
    if (!modelsDownloading) return;
    const timer = setInterval(() => {
      void refreshModels().catch((error) => setError(errorMessage(error)));
    }, 2500);
    return () => clearInterval(timer);
  }, [modelsDownloading, refreshModels]);
  useEffect(() => {
    writeStored(storageKeys.model, model);
  }, [model]);
  const sessionModel = sessions.find((session) => session.id === sessionId)?.model_name;
  useEffect(() => {
    if (
      sessionModel &&
      (!modelInventoryReady.current ||
        sessionModel === "__auto_router__" ||
        sessionModel === "__local_calculator__" ||
        models.some((item) => item.name === sessionModel))
    )
      setModel(sessionModel);
  }, [sessionId, sessionModel]);
  useEffect(() => {
    const savedSession = readStored(storageKeys.session);
    stopWatching();
    setMessages([]);
    setAttachments([]);
    setTranscript(null);
    setSessions([]);
    setSessionId(null);
    current.current = { profileId, sessionId: null };
    if (!profileId) return;
    writeStored(storageKeys.profile, String(profileId));
    let cancelled = false;
    void refreshSessions(profileId)
      .then((values) => {
        if (cancelled) return;
        setSessionId(values.find((item) => item.id === savedSession)?.id ?? values[0]?.id ?? null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, refreshSessions, stopWatching]);
  useEffect(() => {
    stopWatching();
    setMessages([]);
    setAttachments([]);
    setTranscript(null);
    writeStored(storageKeys.session, sessionId ?? "");
    if (!profileId || !sessionId) return;
    const controller = new AbortController();
    const op: Operation = { controller, task: null, profileId, sessionId, cancel: false };
    operation.current = op;
    setBusy(true);
    void loadMessages(profileId, sessionId, controller.signal, op)
      .then(async (items) => {
        if (controller.signal.aborted) return;
        const pending = items.find(
          (item) =>
            item.role === "assistant" && item.task_id && !terminal.has(item.status ?? "completed"),
        );
        if (!pending?.task_id) return;
        const task = await request<ChatTask>(
          `/chat/tasks/${encodeURIComponent(pending.task_id)}?${scopeQuery(profileId, sessionId)}`,
          { signal: controller.signal },
        );
        op.task = task;
        await monitor(task, op, items);
        if (!controller.signal.aborted)
          await loadMessages(profileId, sessionId, controller.signal, op);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted && operation.current === op && !op.cancelReloading) {
          operation.current = null;
          setBusy(false);
        }
      });
    return () => controller.abort();
  }, [sessionId, profileId, loadMessages, monitor, stopWatching]);

  async function send(
    text: string,
    attachmentIds: string[] = [],
    search = false,
    onAccepted?: () => void,
    searchWait?: {
      askContinue: () => Promise<boolean>;
      onDone: () => void;
      onCancelled?: () => void;
    },
  ) {
    // State updates are batched: a second callback can still see busy=false.
    if (!profileId || busy || operation.current) return;
    if (!model && !search) throw new Error("Выберите модель.");
    const p = profileId,
      originalSession = sessionId;
    const op: Operation = {
      controller: new AbortController(),
      task: null,
      profileId: p,
      sessionId: originalSession,
      cancel: false,
    };
    operation.current = op;
    setBusy(true);
    setError("");
    const pendingId = `pending-${crypto.randomUUID()}`;
    op.pendingMessageId = pendingId;
    setMessages((items) => [...items, { id: pendingId, role: "user", content: text }]);
    const diagnosticProfile = profiles.find((item) => item.id === p);
    const log = (
      event: string,
      data: Record<string, unknown> = {},
      level: "info" | "warn" | "error" = "info",
    ) => logDiagnostic(event, diagnosticProfile, originalSession, model, data, level);
    log(search ? "search.started" : "chat.started");
    let finishSearchWait: (() => void) | undefined;
    try {
      if (search) {
        const initial = await request<{
          task_id: string;
          state: string;
          result?: { session_id?: string };
          error?: { detail?: string | { message?: string; code?: string } };
        }>("/chat/knowledge-search/tasks", {
          method: "POST",
          body: { query: text, profile_id: p, session_id: originalSession, model_name: model },
        });
        let task = initial;
        const url = `/chat/knowledge-search/tasks/${encodeURIComponent(task.task_id)}?${scopeQuery(p, originalSession)}`;
        const cancel = async () => {
          await request(url.replace("?", "/cancel?"), { method: "POST", body: {} }).catch(() => {});
        };
        // Stop may have been pressed while the server was accepting the task.
        // Registering an abort listener after that event would leave it running.
        if (op.cancel || op.controller.signal.aborted) {
          await cancel();
          return;
        }
        if (operation.current === op && isCurrent(p, originalSession)) onAccepted?.();
        op.controller.signal.addEventListener(
          "abort",
          () => {
            void cancel();
          },
          { once: true },
        );
        const waitMs =
          Math.max(5, Number(readStored("localcortex.knowledgeSearchWaitSeconds", "30")) || 30) *
          1000;
        let ended = false;
        let waitTimer: ReturnType<typeof setTimeout>;
        const checkWait = async () => {
          const answer = searchWait
            ? await searchWait.askContinue()
            : window.confirm("Поиск ещё выполняется. Продолжить ожидание?");
          if (ended) return;
          if (!answer) {
            op.cancel = true;
            if (operation.current === op && isCurrent(p, originalSession))
              searchWait?.onCancelled?.();
            await cancel();
            op.controller.abort();
          } else waitTimer = setTimeout(checkWait, waitMs);
        };
        waitTimer = setTimeout(checkWait, waitMs);
        finishSearchWait = () => {
          ended = true;
          clearTimeout(waitTimer);
          searchWait?.onDone();
        };
        while (!terminal.has(task.state)) {
          if (op.cancel || op.controller.signal.aborted) {
            await cancel();
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 1000));
          task = await request<typeof initial>(url, { signal: op.controller.signal });
        }
        if (op.cancel || op.controller.signal.aborted) await cancel();
        if (task.state === "failed") {
          const detail = task.error?.detail;
          throw new Error(
            typeof detail === "string" ? detail : detail?.message || "Ошибка поиска в базе.",
          );
        }
        log(task.state === "completed" ? "search.completed" : "search.cancelled", {
          result: task.result,
        });
        const next = task.result?.session_id || originalSession;
        if (next && operation.current === op && isCurrent(p, originalSession)) {
          if (next !== originalSession) setSessionId(next);
          else await loadMessages(p, next, op.controller.signal, op);
        }
      } else {
        const task = await request<ChatTask>("/chat/tasks", {
          method: "POST",
          body: {
            query: text || "Проанализируй прикреплённое изображение.",
            profile_id: p,
            session_id: originalSession || undefined,
            model,
            model_name: model,
            stream:
              (
                (profiles.find((item) => item.id === p)?.preferences?.settings ?? {}) as Record<
                  string,
                  unknown
                >
              ).streaming_enabled !== false,
            ...(attachmentIds.length ? { attachment_ids: attachmentIds } : {}),
          },
        });
        if (operation.current === op && isCurrent(p, originalSession)) onAccepted?.();
        task.id = task.id || task.task_id || "";
        op.task = task;
        op.sessionId = task.session_id;
        log("chat.task_started", { task });
        if (op.cancel) await request(taskUrl(task, "/cancel"), { method: "POST", body: {} });
        if (
          task.session_id !== originalSession &&
          operation.current === op &&
          isCurrent(p, originalSession)
        ) {
          // Opening the accepted session reattaches to the task from its persisted messages.
          setSessionId(task.session_id);
        } else if (operation.current === op && isCurrent(p, originalSession)) {
          const base = await loadMessages(p, task.session_id, op.controller.signal, op).catch(
            (error) => {
              if (
                op.controller.signal.aborted ||
                (error instanceof ApiError && error.status < 500 && error.status !== 429)
              )
                throw error;
              // Acceptance already created a server task. A temporary history
              // outage must not abandon it before SSE/poll recovery can begin.
              return [];
            },
          );
          const completed = await monitor(task, op, base);
          log("chat.task_terminal", { task: completed });
          await loadMessages(p, task.session_id, op.controller.signal, op);
        }
      }
      await refreshSessions(p);
    } catch (e) {
      if (!op.controller.signal.aborted) {
        log(search ? "search.failed" : "chat.failed", { error: e, task: op.task }, "error");
        if (operation.current === op && isCurrent(p, op.sessionId)) setError(errorMessage(e));
        if (op.task?.session_id && isCurrent(p, op.task.session_id))
          await loadMessages(p, op.task.session_id, op.controller.signal, op).catch(() => {});
        if (operation.current === op && isCurrent(p, op.sessionId)) {
          setMessages((items) => items.filter((item) => item.id !== pendingId));
          throw e;
        }
      }
    } finally {
      finishSearchWait?.();
      if (search && isCurrent(p, originalSession))
        setMessages((items) => items.filter((item) => item.id !== pendingId));
      if (operation.current === op && !op.cancelReloading) {
        operation.current = null;
        setBusy(false);
      }
    }
  }
  async function cancel() {
    const op = operation.current;
    if (!op || op.cancelReloading) return;
    op.cancel = true;
    if (op.task) await request(taskUrl(op.task, "/cancel"), { method: "POST", body: {} });
    // Aborting the watcher also runs send()'s finally. Keep this operation
    // owned until the cancellation history reload has applied its scoped result.
    op.cancelReloading = true;
    op.controller.abort();
    // The old cancel request may finish after another task has started.
    if (operation.current !== op) return;
    if (isCurrent(op.profileId, op.sessionId) && op.pendingMessageId)
      setMessages((items) => items.filter((item) => item.id !== op.pendingMessageId));
    try {
      if (op.sessionId && isCurrent(op.profileId, op.sessionId))
        await loadMessages(op.profileId, op.sessionId, undefined, op);
    } finally {
      if (operation.current === op) {
        operation.current = null;
        setBusy(false);
      }
    }
  }
  async function createSession() {
    if (!profileId) return;
    // The backend creates the session with the first accepted prompt.
    stopWatching();
    current.current = { profileId, sessionId: null };
    setSessionId(null);
    setMessages([]);
    setAttachments([]);
    setTranscript(null);
    setError("");
    writeStored(storageKeys.session, "");
  }
  async function renameSession(id: string, title: string) {
    if (!profileId || !title.trim()) return;
    await request(`/sessions/${encodeURIComponent(id)}?${scopeQuery(profileId)}`, {
      method: "PATCH",
      body: { title: title.trim() },
    });
    await refreshSessions(profileId);
  }
  async function deleteSession(id: string) {
    if (!profileId) return;
    await request(`/sessions/${encodeURIComponent(id)}?${scopeQuery(profileId)}`, {
      method: "DELETE",
    });
    const next = await refreshSessions(profileId);
    if (sessionId === id && isCurrent(profileId, id)) setSessionId(next[0]?.id ?? null);
  }
  async function clearTranscript() {
    if (!transcript || !profileId || !sessionId) return;
    await request(
      `/transcripts/${encodeURIComponent(transcript.id)}?${scopeQuery(profileId, sessionId)}`,
      { method: "DELETE" },
    );
    if (isCurrent(profileId, sessionId))
      setTranscript((value) => (value?.id === transcript.id ? null : value));
  }
  return {
    profiles,
    profileId,
    sessions,
    sessionId,
    messages,
    attachments,
    transcript,
    models,
    model,
    healthy,
    busy,
    error,
    setError,
    setProfileId,
    setSessionId,
    setModel,
    refreshProfiles,
    refreshModels,
    send,
    cancel,
    createSession,
    renameSession,
    deleteSession,
    clearTranscript,
    setTranscript,
  };
}
