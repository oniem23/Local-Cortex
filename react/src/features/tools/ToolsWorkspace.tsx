import dialogStyles from "./ToolDialogs.module.css";
import workspaceStyles from "./ToolsWorkspace.module.css";
import { Dialog } from "./Dialog";
import { useEffect, useState } from "react";
import { OcrTool } from "./OcrTool";
import { AsrTool, type ToolTranscript } from "./AsrTool";
import { TtsTool } from "./TtsTool";
import { RagTool } from "./RagTool";
import { VisionRagTool, type VisionRagSource } from "./VisionRagTool";
import type { ToolId, TextToolProps, ToolPreferences } from "./types";
export type { ToolId } from "./types";
export interface ToolsWorkspaceProps extends TextToolProps {
  inventoryRevision?: number;
  activeTool: ToolId | null;
  profileId: number | null;
  sessionId: string | null;
  onClose: () => void;
  onMinimize: () => void;
  visionSource?: VisionRagSource;
  onContextSaved?: (transcript: ToolTranscript) => void;
  latestAssistantText?: string;
  preferences?: ToolPreferences;
  onPreferencesChanged?: () => void;
  asrFile?: File;
  onAsrFileConsumed?: () => void;
  onContextDeleted?: (sourceId: string) => void;
}
const titles: Record<ToolId, string> = {
  rag: "Знания / RAG",
  ocr: "Фото в текст",
  asr: "ASR Studio",
  tts: "TTS Studio",
  vision: "Добавить сообщение в RAG",
};
export function ToolsWorkspace({
  inventoryRevision,
  activeTool,
  profileId,
  sessionId,
  onClose,
  onMinimize,
  onTextReady,
  onSendText,
  visionSource,
  onContextSaved,
  latestAssistantText,
  preferences,
  onPreferencesChanged,
  asrFile,
  onAsrFileConsumed,
  onContextDeleted,
}: ToolsWorkspaceProps) {
  const [visited, setVisited] = useState<ToolId[]>([]);
  const [ragRevision, setRagRevision] = useState(0);
  useEffect(() => {
    if (activeTool)
      setVisited((previous) =>
        previous.includes(activeTool) ? previous : [...previous, activeTool],
      );
  }, [activeTool]);
  const mounted = (tool: ToolId) => activeTool === tool || visited.includes(tool);
  return (
    <Dialog
      open={activeTool !== null}
      windowKey={activeTool === "asr" || activeTool === "tts" ? activeTool : undefined}
      title={activeTool ? titles[activeTool] : "Инструменты"}
      eyebrow="localCortex"
      onClose={() => {
        if (activeTool === "asr" || activeTool === "tts")
          setVisited((previous) => previous.filter((tool) => tool !== activeTool));
        onClose();
      }}
      onMinimize={onMinimize}
      backdropId={
        activeTool === "ocr" ? "ocrBackdrop" : activeTool === "rag" ? "ragBackdrop" : undefined
      }
      className={
        activeTool === "ocr"
          ? `${dialogStyles["settings-panel--compact"]} ${workspaceStyles.ocrPanel}`
          : activeTool === "rag" || activeTool === "vision"
            ? dialogStyles["settings-panel--compact"]
            : ""
      }
    >
      <div hidden={activeTool !== "ocr"}>
        {mounted("ocr") && <OcrTool onTextReady={onTextReady} onSendText={onSendText} />}
      </div>
      <div className={workspaceStyles.asrWorkspace} hidden={activeTool !== "asr"}>
        {mounted("asr") && (
          <AsrTool
            visible={activeTool === "asr"}
            inventoryRevision={inventoryRevision}
            profileId={profileId}
            sessionId={sessionId}
            onTextReady={onTextReady}
            onSendText={onSendText}
            onContextSaved={(transcript) => {
              setRagRevision((value) => value + 1);
              onContextSaved?.(transcript);
            }}
            preferences={preferences?.asr}
            fullAnalysisEnabled={preferences?.settings?.asr_full_analysis_enabled === true}
            onPreferencesChanged={onPreferencesChanged}
            initialFile={asrFile}
            onFileConsumed={onAsrFileConsumed}
          />
        )}
      </div>
      <div hidden={activeTool !== "tts"}>
        {mounted("tts") && (
          <TtsTool
            inventoryRevision={inventoryRevision}
            visible={activeTool === "tts"}
            latestAssistantText={latestAssistantText}
            profileId={profileId}
            preferences={preferences?.tts}
            onPreferencesChanged={onPreferencesChanged}
          />
        )}
      </div>
      <div hidden={activeTool !== "rag"}>
        {mounted("rag") && (
          <RagTool
            refreshKey={ragRevision}
            onContextDeleted={onContextDeleted}
            profileId={profileId}
            sessionId={sessionId}
            enabled={
              preferences?.settings?.rag_enabled === true ||
              preferences?.settings?.rag_enabled === 1 ||
              preferences?.settings?.rag_enabled === "true"
            }
            onPreferencesChanged={onPreferencesChanged}
          />
        )}
      </div>
      <div hidden={activeTool !== "vision"}>
        {mounted("vision") && (
          <VisionRagTool
            key={`${visionSource?.kind || "vision"}:${visionSource?.messageId}`}
            profileId={profileId}
            sessionId={sessionId}
            source={visionSource}
            onSaved={() => setRagRevision((value) => value + 1)}
          />
        )}
      </div>
    </Dialog>
  );
}
