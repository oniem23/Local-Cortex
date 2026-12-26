import { request } from "../../shared/api";

export function expectedShutdownError(error: unknown) {
  const message = String(error instanceof Error ? error.message : error).toLowerCase();
  return [
    "failed to fetch",
    "load failed",
    "networkerror",
    "network request failed",
    "the network connection was lost",
  ].some((part) => message.includes(part));
}
function delay(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      reject(new DOMException("Операция отменена", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, milliseconds);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
}
export async function waitForBackendRestart(signal: AbortSignal): Promise<boolean> {
  await delay(900, signal);
  for (let attempt = 0; attempt < 24; attempt++) {
    const probe = new AbortController();
    const abort = () => probe.abort();
    signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => probe.abort(), 2000);
    try {
      await request("/health", { signal: probe.signal });
      return true;
    } catch {
      if (signal.aborted) throw new DOMException("Операция отменена", "AbortError");
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
    await delay(500, signal);
  }
  return false;
}
export function runtimeRequirements(requirements: string[] = []): string {
  const labels: Record<string, string> = {
    ollama_runtime: "Ollama",
    faster_whisper_runtime: "faster-whisper",
    whisper_cpp_cli: "whisper.cpp CLI",
    whisper_cpp_vad: "Silero VAD для whisper.cpp",
    piper_runtime: "Piper",
  };
  return requirements.map((item) => labels[item] || item).join(", ");
}
