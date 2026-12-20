import typography from "../../shared/Typography.module.css";
import styles from "./ThinkingControl.module.css";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { errorMessage, request } from "../../shared/api";

interface ThinkingMetadata {
  values: (boolean | string)[];
  default?: boolean | string | null;
}
interface ThinkingModel {
  id?: string;
  name?: string;
  thinking?: ThinkingMetadata | null;
  runtime?: { thinking?: ThinkingMetadata | null };
}
interface ThinkingSettings {
  effective?: Record<string, unknown>;
  overrides?: Record<string, unknown>;
}
export interface ThinkingControlProps {
  profileId: number | null;
  sessionId: string | null;
  model: string;
  models: readonly ThinkingModel[];
  showRouterThinking?: boolean;
  refreshKey?: number;
  onError?(message: string): void;
  onChanged?(mode: string): void;
}
function metadataFor(model: string, models: readonly ThinkingModel[]): ThinkingMetadata | null {
  if (model === "__auto_router__") return { values: [true, false], default: null };
  const entry = models.find((item) => (item.id || item.name) === model);
  const raw = entry && Object.hasOwn(entry, "thinking") ? entry.thinking : entry?.runtime?.thinking;
  if (
    !raw ||
    !Array.isArray(raw.values) ||
    !raw.values.length ||
    !raw.values.every(
      (value) => typeof value === "boolean" || (typeof value === "string" && value.length > 0),
    ) ||
    !raw.values.some((value) => value !== false)
  )
    return null;
  return { values: [...new Set(raw.values)], default: raw.default };
}
function normalized(value: unknown, metadata: ThinkingMetadata | null) {
  if (typeof value === "string" && metadata?.values.includes(value)) return value;
  const candidate =
    value === true
      ? "on"
      : value === false
        ? "off"
        : String(value ?? "auto")
            .trim()
            .toLowerCase();
  const choices = [
    "auto",
    ...(metadata?.values || []).map((item) =>
      item === true ? "on" : item === false ? "off" : String(item),
    ),
  ];
  return choices.includes(candidate) ? candidate : "auto";
}
export function ThinkingControl({
  profileId,
  sessionId,
  model,
  models,
  showRouterThinking = false,
  refreshKey = 0,
  onError,
  onChanged,
}: ThinkingControlProps) {
  const metadata = metadataFor(model, models);
  const metadataKey = JSON.stringify(metadata);
  const [settings, setSettings] = useState<ThinkingSettings>({});
  const [mode, setMode] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    setBusy(false);
    setLoaded(false);
    setError("");
    setMode("auto");
    setSettings({});
    if (!profileId || !model || !metadataKey || metadataKey === "null") return;
    const controller = new AbortController();
    void request<ThinkingSettings>(
      `/model_settings?profile_id=${profileId}&model_name=${encodeURIComponent(model)}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (current !== generation.current) return;
        setSettings(data);
        setMode(
          normalized(
            data.overrides?.ollama_think ?? data.effective?.ollama_think,
            JSON.parse(metadataKey) as ThinkingMetadata,
          ),
        );
        setLoaded(true);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted && current === generation.current)
          setError(errorMessage(failure));
      });
    return () => {
      ++generation.current;
      controller.abort();
    };
  }, [profileId, sessionId, model, metadataKey, refreshKey]);
  if (!metadata || (model === "__auto_router__" && !showRouterThinking)) return null;
  const choices = [
    { value: "auto", label: "Auto" },
    ...metadata.values.map((value) => ({
      value: value === true ? "on" : value === false ? "off" : String(value),
      label: value === true ? "On" : value === false ? "Off" : String(value),
    })),
  ];
  const save = async (next: string) => {
    if (busy || !loaded || !profileId || !choices.some((choice) => choice.value === next)) return;
    const current = generation.current;
    setBusy(true);
    setError("");
    try {
      const updated = await request<ThinkingSettings>("/model_settings", {
        method: "POST",
        body: {
          ...(settings.overrides || {}),
          profile_id: profileId,
          model_name: model,
          ollama_think: next,
        },
      });
      if (current !== generation.current) return;
      setSettings(updated);
      const selected = normalized(
        updated.overrides?.ollama_think ?? updated.effective?.ollama_think ?? next,
        metadata,
      );
      setMode(selected);
      onChanged?.(selected);
    } catch (failure) {
      if (current === generation.current) {
        const message = errorMessage(failure);
        setError(message);
        onError?.(message);
      }
    } finally {
      if (current === generation.current) setBusy(false);
    }
  };
  return (
    <div
      className={`${styles.control}${mode !== "off" && mode !== "auto" ? ` ${styles.enabled}` : ""}`}
      data-thinking-mode={mode}
      title="Режим рассуждения модели. Trace открывается отдельно у ответа."
    >
      <div
        className={styles.segments}
        style={
          {
            "--thinking-segment-count": choices.length,
            "--thinking-selected-index": Math.max(
              0,
              choices.findIndex((choice) => choice.value === mode),
            ),
            "--thinking-has-selection": 1,
          } as CSSProperties
        }
        role="radiogroup"
        aria-label="Thinking — режим рассуждения"
      >
        {choices.map((choice) => (
          <button
            type="button"
            className={styles.option}
            key={choice.value}
            role="radio"
            aria-checked={mode === choice.value}
            disabled={busy || !loaded}
            onClick={() => void save(choice.value)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {error && (
        <span className={typography["inline-status"]} role="status">
          {error}
        </span>
      )}
    </div>
  );
}
