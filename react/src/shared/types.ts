export type Theme = "dark" | "light";
export interface Profile {
  id: number;
  name: string;
  description?: string | null;
  preferences?: Record<string, unknown>;
}
export interface ChatSession {
  id: string;
  title: string;
  model_name?: string;
  updated_at?: string;
}
export interface ChatAttachment {
  id: string;
  message_id?: string | number;
  original_name?: string;
  thumbnail_url?: string;
  media_url: string;
  size_bytes?: number;
}
export interface ChatMessage {
  id: string | number;
  role: "user" | "assistant" | "system";
  content: string;
  status?: string;
  task_id?: string;
  created_at?: string;
  live_reasoning?: string;
  has_reasoning?: boolean;
  model?: string;
  error?: string;
}
export interface ChatTask {
  id: string;
  task_id?: string;
  state: string;
  profile_id: number;
  session_id: string;
  user_message_id?: string | number;
  assistant_message_id?: string | number;
  model_name?: string;
  message?: string;
  timeout_seconds?: number;
  created_at?: string;
}
export interface ModelEntry {
  name: string;
  title?: string;
  model_id?: string;
  id?: string;
  capabilities?: string[];
  thinking?: { values: (boolean | string)[]; default?: boolean | string | null } | null;
  runtime?: {
    thinking?: { values: (boolean | string)[]; default?: boolean | string | null } | null;
  };
}
export interface Transcript {
  id: string | number;
  text?: string;
  transcript?: string;
  content?: string;
  title?: string;
}
