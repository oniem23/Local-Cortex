import { emitRuntimeDiagnostic } from "../../../frontend/js/runtime_diagnostics.mjs";
import type { Profile } from "./types";
export function logDiagnostic(
  event: string,
  profile: Profile | undefined,
  sessionId: string | null,
  model: string,
  data: Record<string, unknown> = {},
  level: "info" | "warn" | "error" = "info",
) {
  const settings = (profile?.preferences?.settings ?? {}) as Record<string, unknown>;
  if (event.startsWith("chat.") && !settings.chat_console_diagnostics_enabled) return;
  emitRuntimeDiagnostic(
    event,
    {
      profile_id: profile?.id ?? null,
      session_id: sessionId,
      model,
      rag_context_enabled: settings.rag_enabled === true,
    },
    data,
    level,
  );
}
