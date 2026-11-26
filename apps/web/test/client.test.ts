import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "../src/api/client";

function mockFetch(response: Response) {
  const fetchMock = vi.fn(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("always sends cookies (credentials: include)", async () => {
    const fetchMock = mockFetch(Response.json({ ok: true }));
    await apiFetch("/api/health");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({ method: "GET", credentials: "include" }),
    );
  });

  it("sends a JSON body with the right content type", async () => {
    const fetchMock = mockFetch(Response.json({ ok: true }));
    await apiFetch("/api/auth/login", { method: "POST", body: { email: "a@b.co" } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "a@b.co" }),
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("returns the parsed JSON on success", async () => {
    mockFetch(Response.json({ ok: true, db: "up" }));
    await expect(apiFetch("/api/health")).resolves.toEqual({ ok: true, db: "up" });
  });

  it("returns undefined for 204 No Content", async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(apiFetch("/api/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("turns the API error shape into an ApiError", async () => {
    mockFetch(
      Response.json({ error: { code: "EMAIL_TAKEN", message: "Already exists" } }, { status: 409 }),
    );
    const error = await apiFetch("/api/auth/register", { method: "POST", body: {} }).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "EMAIL_TAKEN", message: "Already exists" });
  });

  it("still gives an ApiError when the error body is not JSON", async () => {
    mockFetch(new Response("Bad Gateway", { status: 502 }));
    const error = await apiFetch("/api/me").catch((e) => e);
    expect(error).toMatchObject({ status: 502, code: "UNKNOWN_ERROR" });
  });
});
