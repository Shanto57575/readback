// A tiny client for Vapi's REST API (https://api.vapi.ai). Server-side only: it uses the
// private key, which must never reach the browser or the logs.

export const VAPI_API_URL = "https://api.vapi.ai";

export type VapiFetch = (url: string, init: RequestInit) => Promise<Response>;

export class VapiApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`Vapi API answered ${status}: ${body.slice(0, 500)}`);
  }
}

export async function vapiRequest<T>(
  privateKey: string,
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown,
  fetchImpl: VapiFetch = fetch,
): Promise<T> {
  const res = await fetchImpl(`${VAPI_API_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${privateKey}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new VapiApiError(res.status, text);
  return (text ? JSON.parse(text) : null) as T;
}

// GET /call for one assistant, newest first (Vapi's default). limit max is 1000.
export function vapiListCalls(privateKey: string, fetchImpl: VapiFetch = fetch) {
  return <T>(assistantId: string, createdAfter: Date) => {
    const query = new URLSearchParams({ assistantId, createdAtGt: createdAfter.toISOString(), limit: "1000" });
    return vapiRequest<T[]>(privateKey, "GET", `/call?${query}`, undefined, fetchImpl);
  };
}
