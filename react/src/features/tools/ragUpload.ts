export interface UploadFailure {
  file?: string;
  code?: string;
  error?: string;
  message?: string;
}
export interface UploadReport {
  saved: unknown[];
  errors: UploadFailure[];
  processed: number;
  total: number;
  notProcessed: number;
}
export function splitRagUpload(files: File[], maxFiles = 12, maxBytes = 20 * 1024 * 1024) {
  const batches: File[][] = [];
  let batch: File[] = [],
    bytes = 0;
  for (const file of files) {
    if (batch.length && (batch.length >= maxFiles || bytes + file.size > maxBytes)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(file);
    bytes += file.size;
  }
  if (batch.length) batches.push(batch);
  return batches;
}
export async function uploadRagBatches(
  files: File[],
  send: (batch: File[]) => Promise<{ saved?: unknown[]; errors?: UploadFailure[] }>,
  onProgress: (report: UploadReport) => void,
): Promise<UploadReport> {
  const result: UploadReport = {
    saved: [],
    errors: [],
    processed: 0,
    total: files.length,
    notProcessed: 0,
  };
  for (const batch of splitRagUpload(files)) {
    try {
      const response = await send(batch);
      result.saved.push(...(response.saved || []));
      result.errors.push(...(response.errors || []));
      result.processed += batch.length;
      onProgress({ ...result });
    } catch (error) {
      result.errors.push({
        code: "rag_upload_request_failed",
        message: error instanceof Error ? error.message : String(error),
      });
      result.notProcessed = files.length - result.processed;
      break;
    }
  }
  return result;
}
