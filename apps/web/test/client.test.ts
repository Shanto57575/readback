import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, NETWORK_MESSAGE, SERVER_MESSAGE } from "../src/api/client";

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

describe("error messages people see", () => {
  const shownMessage = async () => ((await apiFetch("/api/auth/login").catch((e) => e)) as ApiError).message;

  it.each([500, 502, 503, 504])("shows one plain sentence for a %i, never the status code", async (status) => {
    mockFetch(new Response("<html>502</html>", { status }));
    expect(await shownMessage()).toBe(SERVER_MESSAGE);
  });

  it("hides the API's own wording for a 500", async () => {
    mockFetch(Response.json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } }, { status: 500 }));
    expect(await shownMessage()).toBe(SERVER_MESSAGE);
  });

  it("keeps the API's message for a mistake the user can fix", async () => {
    mockFetch(Response.json({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } }, { status: 401 }));
    expect(await shownMessage()).toBe("Invalid email or password");
  });

  it("asks to wait on a 429 without a message", async () => {
    mockFetch(new Response(null, { status: 429 }));
    expect(await shownMessage()).toBe("Too many attempts. Please wait a moment and try again.");
  });

  it("says the server can't be reached when the request never gets an answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const error = await apiFetch("/api/me").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR", message: NETWORK_MESSAGE });
  });
});
