export type ToolId = "rag" | "ocr" | "asr" | "tts" | "vision";
export interface ToolPreferences {
  settings?: { rag_enabled?: boolean | string | number; asr_full_analysis_enabled?: boolean };
  asr?: {
    studio_model?: string;
    model?: string;
    prompt_preset?: string;
    beam_size?: number;
    threads?: number;
    analysis_language?: string;
  };
  tts?: { provider?: string; voice_id?: string; speed?: number | string };
}
export interface TextToolProps {
  onTextReady?: (text: string) => void;
  onSendText?: (text: string) => void;
}
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
