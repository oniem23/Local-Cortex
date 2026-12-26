import { useCallback, useRef, useState, type RefObject } from "react";
import { request, errorMessage } from "../../shared/api";
import { modelId, type LibraryModel } from "../model-library/ModelLibrary";
import type { ModelDownload as Download } from "./SettingsDownloads";
import { downloadKey } from "./modelOperations";
export interface SettingsProfile {
  id: number;
  name: string;
  description?: string | null;
  system_prompt?: string | null;
  preferences?: Record<string, Record<string, unknown>>;
}
interface Inventory {
  error?: string | null;
  installed?: LibraryModel[];
  catalog?: LibraryModel[];
  recommended?: LibraryModel[];
  utility?: LibraryModel[];
  vision_catalog?: LibraryModel[];
  downloads?: Download[];
}

export function useSettingsInventory(
  transferView: RefObject<{ open: boolean; revision: number }>,
  onModelsChanged: (kind?: "chat" | "asr" | "tts") => void,
) {
  const [profiles, setProfiles] = useState<SettingsProfile[]>([]);
  const [profilesView, setProfilesView] = useState(-1);
  const [inventory, setInventory] = useState<Inventory>({});
  const [extraDownloads, setExtraDownloads] = useState<{ asr: Download[]; tts: Download[] }>({
    asr: [],
    tts: [],
  });
  const [acceptedDownloads, setAcceptedDownloads] = useState<Download[]>([]);
  const [inventoryError, setInventoryError] = useState("");
  const modelsChanged = useRef(onModelsChanged);
  modelsChanged.current = onModelsChanged;
  const inventorySignatures = useRef(new Map<string, string>());
  const notifyInventory = (kind: "chat" | "asr" | "tts", entries: unknown[]) => {
    const signature = JSON.stringify(entries.map((entry) => JSON.stringify(entry)).sort());
    if (inventorySignatures.current.get(kind) === signature) return;
    inventorySignatures.current.set(kind, signature);
    modelsChanged.current(kind);
  };
  const observeDownloads = (items: Download[]) => {
    const observed = new Set(items.map(downloadKey));
    setAcceptedDownloads((current) => current.filter((item) => !observed.has(downloadKey(item))));
  };
  const [asrModels, setAsrModels] = useState<LibraryModel[]>([]);
  const [ttsModels, setTtsModels] = useState<LibraryModel[]>([]);
  const [voices, setVoices] = useState<LibraryModel[]>([]);
  const [ttsVoicesView, setTtsVoicesView] = useState(-1);
  const inventoryRequests = useRef({ profiles: 0, models: 0, asr: 0, tts: 0 });
  const loadProfiles = useCallback(async () => {
    const view = transferView.current.revision;
    const revision = ++inventoryRequests.current.profiles;
    const data = await request<{ profiles?: SettingsProfile[] }>("/profiles");
    if (revision !== inventoryRequests.current.profiles) return;
    setProfiles(data.profiles || []);
    setProfilesView(view);
  }, []);
  const loadModels = useCallback(async () => {
    const revision = ++inventoryRequests.current.models;
    const data = await request<Inventory>("/models", { signal: AbortSignal.timeout(15000) });
    if (revision !== inventoryRequests.current.models) return;
    if (data.error)
      throw new Error(
        "Не удалось получить список моделей Ollama. Проверьте подключение и обновите список.",
      );
    setInventory(data);
    observeDownloads((data.downloads || []).map((item) => ({ ...item, source: "chat" })));
    notifyInventory(
      "chat",
      (data.installed || []).map((item) => [
        item.name || item.id,
        item.id,
        item.thinking,
        item.runtime?.thinking,
      ]),
    );
  }, []);
  const loadAsr = useCallback(async () => {
    const revision = ++inventoryRequests.current.asr;
    const data = await request<{ items?: LibraryModel[]; downloads?: Download[] }>(
      "/whisper/models",
      { signal: AbortSignal.timeout(15000) },
    );
    if (revision !== inventoryRequests.current.asr) return;
    setAsrModels(data.items || []);
    observeDownloads((data.downloads || []).map((item) => ({ ...item, source: "asr" })));
    notifyInventory(
      "asr",
      (data.items || []).map((item) => [
        modelId(item),
        item.installed,
        item.ready,
        item.runtime_installed,
      ]),
    );
    setExtraDownloads((current) => ({
      ...current,
      asr: (data.downloads || []).map((item) => ({ ...item, source: "asr" })),
    }));
  }, []);
  const loadTts = useCallback(async (forceCatalog = false) => {
    const view = transferView.current.revision;
    const revision = ++inventoryRequests.current.tts;
    const results = await Promise.allSettled([
      request<{ items?: LibraryModel[] }>(
        forceCatalog ? "/tts/voice-library?force_refresh=true" : "/tts/voice-library",
        {
          signal: AbortSignal.timeout(15000),
        },
      ),
      request<{ items?: LibraryModel[] }>("/tts/voices", { signal: AbortSignal.timeout(15000) }),
      request<{ items?: Download[] }>("/tts/voice-library/downloads", {
        signal: AbortSignal.timeout(15000),
      }),
    ]);
    if (revision !== inventoryRequests.current.tts) return;
    const [library, local, downloads] = results;
    if (library.status === "fulfilled") setTtsModels(library.value.items || []);
    if (local.status === "fulfilled") {
      setVoices(local.value.items || []);
      setTtsVoicesView(view);
      notifyInventory("tts", local.value.items || []);
    } else setTtsVoicesView(-1);
    if (downloads.status === "fulfilled") {
      observeDownloads((downloads.value.items || []).map((item) => ({ ...item, source: "tts" })));
      setExtraDownloads((current) => ({
        ...current,
        tts: (downloads.value.items || []).map((item) => ({ ...item, source: "tts" })),
      }));
    }
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    if (failures.length)
      throw new Error(failures.map((result) => errorMessage(result.reason)).join("; "));
  }, []);
  return {
    profiles,
    profilesView,
    inventory,
    extraDownloads,
    acceptedDownloads,
    setAcceptedDownloads,
    inventoryError,
    setInventoryError,
    asrModels,
    ttsModels,
    voices,
    ttsVoicesView,
    loadProfiles,
    loadModels,
    loadAsr,
    loadTts,
  };
}
