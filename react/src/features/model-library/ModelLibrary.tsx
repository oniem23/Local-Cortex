import { Button } from "../../components/Button";
import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import fields from "../../components/Fields.module.css";
import styles from "./ModelLibrary.module.css";
import { useState } from "react";

export interface ThinkingMetadata {
  values: (boolean | string)[];
  default?: boolean | string | null;
}

export interface LibraryModel {
  available?: boolean;
  thinking?: ThinkingMetadata | null;
  id?: string;
  key?: string;
  runtime_installed?: boolean;
  installed_voice_ids?: string[];
  name?: string;
  model?: string;
  voice_id?: string;
  title?: string;
  label?: string;
  description?: string;
  category?: string;
  language?: string;
  language_name?: string;
  language_code?: string;
  country_name?: string;
  quality?: string;
  aliases?: string[];
  installed?: boolean;
  ready?: boolean;
  active?: boolean;
  utility?: boolean;
  size_label?: string;
  size_gb?: number;
  state?: string;
  runtime?: {
    installed?: boolean;
    state?: string;
    active?: boolean;
    thinking?: ThinkingMetadata | null;
  };
}
export function modelId(model: LibraryModel): string {
  return String(model.id || model.key || model.voice_id || model.name || model.model || "");
}
export function modelSearchText(item: LibraryModel): string {
  return [
    modelId(item),
    item.title,
    item.label,
    item.name,
    item.language,
    item.language_name,
    item.language_code,
    item.country_name,
    item.quality,
    ...(item.aliases || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}
export interface ModelLibraryProps {
  items: LibraryModel[];
  installed?: string[];
  selected?: string;
  busy?: boolean;
  pending?: string[];
  searchable?: boolean;
  onSelect?(id: string): void;
  onDownload?(id: string): void;
  onDelete?(id: string): void;
  onUpdate?(id: string): void;
  onCheckUpdate?(id: string): void;
  onPreview?(id: string): void;
}
const categories: Record<string, string> = {
  fast_rag: "Быстрый RAG",
  default_chat: "Чат",
  thinking: "Рассуждения",
  pipeline_heavy: "Анализ",
  code: "Код",
  code_alt: "Код · альтернатива",
  experimental: "Экспериментальная",
  utility_router: "Маршрутизатор",
};

export function ModelLibrary({
  items,
  installed = [],
  selected,
  busy,
  pending = [],
  searchable,
  onSelect,
  onDownload,
  onDelete,
  onUpdate,
  onCheckUpdate,
  onPreview,
}: ModelLibraryProps) {
  const [query, setQuery] = useState("");
  const matches = items.filter((item) => modelSearchText(item).includes(query.toLowerCase()));
  const isInstalled = (item: LibraryModel) =>
    installed.includes(modelId(item)) ||
    item.installed ||
    item.ready ||
    item.runtime_installed ||
    item.runtime?.installed ||
    item.runtime?.state === "installed";
  const isReady = (item: LibraryModel) =>
    item.ready ??
    (item.runtime_installed !== undefined
      ? !!item.installed && item.runtime_installed
      : !!isInstalled(item));
  return (
    <>
      {searchable && (
        <label className={fields["field"]}>
          <span className={fields["field__label"]}>Поиск моделей</span>
          <input
            className={fields["field__control"]}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      <div className={styles["model-library"]}>
        {!matches.length && <p className={typography["subtle"]}>Модели не найдены.</p>}
        {[true, false].map((local) => {
          const group = matches.filter((item) => Boolean(isInstalled(item)) === local);
          if (!group.length) return null;
          return (
            <section className={styles["model-library__group"]} key={String(local)}>
              <h4 className={styles["model-library__group-title"]}>
                <span>{local ? "Установлены" : "Каталог"}</span>
                <span className={styles["model-library__count"]}>{group.length}</span>
              </h4>
              <div className={styles["model-library__list"]}>
                {group.map((item) => {
                  const id = modelId(item);
                  const ready = isReady(item);
                  const downloading = pending.includes(id);
                  const active =
                    selected === id ||
                    Boolean(selected && item.installed_voice_ids?.includes(selected));
                  return (
                    <article
                      className={`${styles["model-row"]}${local ? ` ${styles["model-row--installed"]}` : ""}${active ? ` ${styles["model-row--selected"]}` : ""}`}
                      key={id}
                    >
                      <div className={styles["model-row__copy"]}>
                        <div data-model-title-line className={styles["model-row__title-line"]}>
                          <h5 className={styles["model-row__title"]}>
                            {item.title || item.label || id}
                          </h5>
                          <span
                            className={`${controls["status-badge"]} ${controls[local ? "status-badge--success" : "status-badge--muted"]}`}
                          >
                            {downloading
                              ? "Загружается"
                              : local
                                ? item.available === false
                                  ? "Недоступна"
                                  : ready
                                    ? "Установлена"
                                    : "Требуется подготовка"
                                : "Не установлена"}
                          </span>
                          {(item.active || item.runtime?.active) && (
                            <span
                              className={
                                controls["status-badge"] + " " + controls["status-badge--active"]
                              }
                            >
                              В памяти
                            </span>
                          )}
                        </div>
                        <p className={styles["model-row__meta"]}>
                          {[
                            categories[item.category || ""] || item.category,
                            item.language,
                            item.size_label || (item.size_gb ? `${item.size_gb} GB` : ""),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {item.description && (
                          <p className={styles["model-row__description"]}>{item.description}</p>
                        )}
                      </div>
                      <div className={styles["model-row__actions"]}>
                        {item.utility ? (
                          <span className={styles["model-row__utility"]}>Служебная модель</span>
                        ) : local && ready && onSelect ? (
                          <Button
                            variant={active ? "primary" : "ghost"}
                            type="button"
                            disabled={busy || active || downloading || item.available === false}
                            onClick={() => onSelect(item.installed_voice_ids?.[0] || id)}
                          >
                            {active ? "Выбрана" : "Выбрать"}
                          </Button>
                        ) : null}
                        {(!local || !ready) && onDownload && (
                          <Button
                            variant="primary"
                            disabled={busy || downloading}
                            type="button"
                            onClick={() => onDownload(id)}
                          >
                            {local ? "Подготовить" : "Скачать"}
                          </Button>
                        )}
                        {local && onPreview && (
                          <Button
                            variant="ghost"
                            disabled={busy || downloading}
                            onClick={() => onPreview(id)}
                          >
                            Превью
                          </Button>
                        )}
                        {local && onCheckUpdate && (
                          <Button
                            variant="ghost"
                            disabled={busy || downloading}
                            type="button"
                            onClick={() => onCheckUpdate(id)}
                          >
                            Проверить обновления
                          </Button>
                        )}
                        {local && ready && onUpdate && (
                          <Button
                            variant="ghost"
                            disabled={busy || downloading}
                            type="button"
                            onClick={() => onUpdate(id)}
                          >
                            Обновить
                          </Button>
                        )}
                        {local && onDelete && (
                          <Button
                            variant="danger"
                            disabled={busy || downloading}
                            type="button"
                            onClick={() => onDelete(id)}
                          >
                            Удалить
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
