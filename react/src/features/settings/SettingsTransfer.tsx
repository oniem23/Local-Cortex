import { Button, Checkbox } from "../../components";
import settingsCards from "./SettingsCards.module.css";
import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import { formatBytes } from "./SettingsDownloads";
import type { SettingsTransferState } from "./useSettingsTransfer";

export function SettingsTransfer({
  transfer,
  busy,
  run,
}: {
  transfer: SettingsTransferState;
  busy: boolean;
  run(operation: () => Promise<void>): Promise<void>;
}) {
  const {
    previewModels,
    selected,
    setSelected,
    exportSize,
    transferId,
    importInput,
    importBundle,
    createExport,
    dismissPreview,
  } = transfer;
  return (
    <>
      <input
        id="importModelsInput"
        ref={importInput}
        type="file"
        accept=".localcortex-models"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void run(() => importBundle(file));
        }}
      />
      {previewModels && (
        <section className={[settingsCards["info-card"]].join(" ")}>
          <h4>Экспорт моделей</h4>
          <Checkbox
            disabled={busy || !previewModels.some((item) => item.selectable)}
            checked={
              previewModels.some((item) => item.selectable) &&
              selected.length === previewModels.filter((item) => item.selectable).length
            }
            ref={(element) => {
              if (element)
                element.indeterminate =
                  selected.length > 0 &&
                  selected.length < previewModels.filter((item) => item.selectable).length;
            }}
            onChange={(event) =>
              setSelected(
                event.target.checked
                  ? previewModels.filter((item) => item.selectable).map((item) => item.id)
                  : [],
              )
            }
            label="Выбрать все готовые модели"
          />
          <p className={[typography["subtle"]].join(" ")}>
            Выбрано {selected.length} из {previewModels.filter((item) => item.selectable).length}
            {exportSize ? ` · весь набор ${formatBytes(exportSize)}` : ""}
          </p>
          {previewModels.map((item) => (
            <Checkbox
              key={item.id}
              disabled={!item.selectable || busy}
              checked={selected.includes(item.id)}
              onChange={(event) =>
                setSelected((current) =>
                  event.target.checked
                    ? [...current, item.id]
                    : current.filter((value) => value !== item.id),
                )
              }
              label={
                <>
                  {item.title || item.model_id || item.name || item.id}
                  {item.family ? ` · ${item.family}` : ""}
                  {item.size ? ` · ${formatBytes(item.size)}` : ""}
                  {item.reason ? ` · ${item.reason}` : ""}
                </>
              }
            />
          ))}
          <div data-control="button-row" className={[controls["button-row"]].join(" ")}>
            <Button
              variant="primary"
              disabled={busy || Boolean(transferId) || !selected.length}
              onClick={() => void run(createExport)}
            >
              Создать архив
            </Button>
            <Button variant="ghost" onClick={dismissPreview}>
              Отмена
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
