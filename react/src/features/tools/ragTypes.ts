export interface EmbeddingDescriptor {
  provider?: string;
  model?: string;
  version?: string;
  dimensions?: number;
}
export interface RagOperation {
  task_id: string;
  status: string;
  processed_chunks?: number;
  total_chunks?: number;
  error_code?: string;
  embedding?: EmbeddingDescriptor;
}
export interface RagStatus {
  files?: string[];
  contexts?: { source_id: string; title?: string }[];
  file_count?: number;
  source_dir?: string;
  supported_suffixes?: string[];
  stats?: { total_chunks?: number; chunks?: number; documents?: number; embeddings?: number };
  embedding?: EmbeddingDescriptor;
  embedding_generation?: {
    status?: string;
    error_code?: string;
    indexed_chunks?: number;
    total_chunks?: number;
    missing_chunks?: number;
    pending_sources?: number;
    operation?: RagOperation;
    available_generations?: {
      embedding_model: string;
      indexed_chunks: number;
      updated_at?: string;
    }[];
  };
}
export interface EmbeddingSetup {
  model?: string;
  installed?: boolean;
  active?: boolean;
  configured?: boolean;
  message?: string;
  provider?: EmbeddingDescriptor;
  operation?: RagOperation;
  download?: {
    task_id?: string;
    state?: string;
    message?: string;
    total?: number;
    completed?: number;
  };
}
export interface RagAudit {
  source_count?: number;
  duplicate_ratio?: number;
  exact_duplicate_groups?: string[][];
  near_duplicate_pairs?: string[][];
  duplicate_or_boilerplate_sources?: string[];
  boilerplate_sources?: string[];
  oversized_sources?: string[];
  missing_heading_sources?: string[];
  stale_sources?: string[];
  potential_conflict_sources?: string[];
  suspicious_instruction_sources?: string[];
}
export function ragError(code?: string) {
  const labels: Record<string, string> = {
    rag_embedding_configuration_error: "Проверьте настройки embedding provider.",
    rag_embedding_provider_unavailable: "Локальная embedding-модель недоступна.",
    rag_embedding_provider_incompatible: "Embedding provider вернул несовместимые векторы.",
    rag_embedding_source_changed:
      "Источники изменились во время работы. Запустите переиндексацию ещё раз.",
    rag_embedding_reindex_failed: "Переиндексация завершилась ошибкой.",
  };
  return labels[code || ""] || code || "Переиндексация завершилась ошибкой.";
}
