// Small fetch wrapper for the Readback API. Every call sends the session cookie
// (credentials: "include") and turns `{ error: { code, message } }` responses into ApiError.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown };

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body } = options;
  const init: RequestInit = { method, credentials: "include", headers: {} };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }

  const res = await fetch(path, init).catch(() => {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_MESSAGE);
  });
  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw toApiError(res.status, data);
  return data as T;
}

// What people see when the problem is not theirs to fix. Never a status code or a server detail.
export const SERVER_MESSAGE = "Something went wrong. Please try again.";
export const NETWORK_MESSAGE = "Can't reach Readback. Check your internet connection and try again.";
const RATE_LIMIT_MESSAGE = "Too many attempts. Please wait a moment and try again.";

// A 4xx message from our API is meant for the user ("Invalid email or password") and is kept.
// A 5xx (our API failed, or the host in front of it got no answer) always gets SERVER_MESSAGE.
function toApiError(status: number, data: unknown): ApiError {
  const error = (data as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  const code = typeof error?.code === "string" ? error.code : "UNKNOWN_ERROR";
  if (status >= 500) return new ApiError(status, code, SERVER_MESSAGE);
  if (typeof error?.message === "string") return new ApiError(status, code, error.message);
  return new ApiError(status, code, status === 429 ? RATE_LIMIT_MESSAGE : SERVER_MESSAGE);
}
