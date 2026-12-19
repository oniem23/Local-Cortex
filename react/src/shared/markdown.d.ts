declare module "*.mjs" {
  export function parseOllamaInstallInput(value: string): { model: string; ignoredRun: boolean };
  export function emitRuntimeDiagnostic(
    event: string,
    context: Record<string, unknown>,
    data: Record<string, unknown>,
    level?: "info" | "warn" | "error",
  ): unknown;
  export function buildSelectableChatModels(
    catalog: import("./types").ModelEntry[],
    excluded: import("./types").ModelEntry[],
    installed: import("./types").ModelEntry[],
  ): import("./types").ModelEntry[];
  export function formatRichMessage(
    value: string,
    options?: { registerCodeBlock?: (code: string) => number },
  ): string;
}
