export const storageKeys = {
  profile: "localcortex_simple_profile_id",
  session: "localcortex_simple_session_id",
  model: "localcortex_simple_llm_model",
  theme: "localcortex_simple_theme",
  asrHistoryCollapsed: "localcortex_simple_asr_history_collapsed",
  ttsHistoryCollapsed: "localcortex_simple_tts_history_collapsed",
  asrAnalysisMode: "localcortex_simple_asr_analysis_mode",
};
export function readStored(key: string, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage may be unavailable. */
  }
}
