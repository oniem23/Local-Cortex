function list<T>(value: readonly T[] | null | undefined): readonly T[] {
  return Array.isArray(value) ? value : [];
}

function modelId(item: ChatModelIdentity | null | undefined): string {
  // Ollama inventory records use `id` for the digest and `name` for the
  // selectable model tag. Prefer the tag so catalog entries deduplicate and
  // custom models never appear under their digest.
  return String(item?.name || item?.id || "").trim();
}

export interface ChatModelIdentity {
  name?: string;
  id?: string;
  capabilities?: readonly string[];
}

export interface CustomInstalledMetadata {
  id: string;
  name: string;
  title: string;
  category: string;
  weight: string;
  recommended: boolean;
  experimental: boolean;
  custom_installed: boolean;
  description: string;
}

export function buildSelectableChatModels<T extends ChatModelIdentity>(
  catalog: readonly T[] | null | undefined,
  excludedCatalogs: readonly ChatModelIdentity[] | null | undefined,
  installedModels: readonly T[] | null | undefined,
): (T | (T & CustomInstalledMetadata))[] {
  const chatCatalog = list(catalog).filter((item) => modelId(item));
  const excludedIds = new Set(list(excludedCatalogs).map(modelId).filter(Boolean));
  const knownIds = new Set([...chatCatalog.map(modelId), ...excludedIds]);
  const customInstalled = list(installedModels)
    .filter((item) => {
      const name = modelId(item);
      if (!name || knownIds.has(name)) return false;
      const capabilities = Array.isArray(item?.capabilities)
        ? item.capabilities.map((value: string) =>
            String(value || "")
              .trim()
              .toLowerCase(),
          )
        : [];
      const textCapable = capabilities.some((value) =>
        ["text", "completion", "chat"].includes(value),
      );
      return !(capabilities.includes("embedding") && !textCapable);
    })
    .map((item) => {
      const name = modelId(item);
      knownIds.add(name);
      return {
        ...item,
        id: name,
        name,
        title: name,
        category: "installed_custom",
        weight: "local",
        recommended: false,
        experimental: false,
        custom_installed: true,
        description: "Установлена локально в Ollama и отсутствует в каталоге localCortex.",
      };
    });
  return [...chatCatalog, ...customInstalled];
}
