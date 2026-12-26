export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public payload: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function request<T = Record<string, unknown>>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers = { ...options.headers };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body,
    signal: options.signal,
  });
  const raw = await response.text();
  let payload: unknown = {};
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = { message: raw };
    }
  }
  if (!response.ok) {
    const data = (payload && typeof payload === "object" ? payload : {}) as {
      detail?: string | { message?: string };
      message?: string;
    };
    const message =
      typeof data.detail === "string"
        ? data.detail
        : (data.detail?.message ?? data.message ?? response.statusText);
    throw new ApiError(message || `HTTP ${response.status}`, response.status, payload);
  }
  return payload as T;
}

const ADMIN_TOKEN_KEY = "localcortex_admin_token";
export function cachedAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}
export function cacheAdminToken(token: string) {
  try {
    if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* Storage may be unavailable. */
  }
}
export async function privilegedRequest<T = Record<string, unknown>>(
  path: string,
  options: RequestOptions = {},
  auth: { retry?: boolean; interactive?: boolean } = {},
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token =
      cachedAdminToken() ||
      (auth.interactive === false
        ? ""
        : window
            .prompt("Введите ADMIN_TOKEN для привилегированной операции localCortex", "")
            ?.trim());
    if (!token) throw new Error("Для операции требуется ADMIN_TOKEN из .env.");
    cacheAdminToken(token);
    try {
      return await request<T>(path, {
        ...options,
        headers: { ...options.headers, "X-LocalCortex-Admin-Token": token },
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 403 &&
        attempt === 0 &&
        auth.retry !== false
      )
        cacheAdminToken("");
      else throw error;
    }
  }
  throw new Error("Не удалось подтвердить ADMIN_TOKEN.");
}
export function errorMessage(error: unknown) {
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || /signal timed out|operation.*timed out/i.test(error.message))
  )
    return "Сервер не ответил вовремя. Повторите загрузку; если ошибка сохраняется, проверьте доступность сервиса.";
  return error instanceof Error ? error.message : String(error);
}
export function scopeQuery(profileId: number | null, sessionId?: string | null) {
  const params = new URLSearchParams();
  if (profileId !== null) params.set("profile_id", String(profileId));
  if (sessionId) params.set("session_id", sessionId);
  return params.toString();
}
