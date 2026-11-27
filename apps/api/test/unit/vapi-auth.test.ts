import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MAX_SIGNATURE_AGE_MS, verifyVapiRequest } from "../../src/vapi/auth.js";
import { hmacHeaders } from "../helpers/vapi.js";

const secret = "a".repeat(64);
const body = Buffer.from('{"message":{"type":"status-update"}}');
const now = 1_790_000_000_000;
const bearer = { authMode: "bearer", secret } as const;
const hmac = { authMode: "hmac", secret } as const;

describe("bearer auth", () => {
  it("accepts Authorization: Bearer and the legacy X-Vapi-Secret", () => {
    expect(verifyVapiRequest(body, { authorization: `Bearer ${secret}` }, bearer, now).ok).toBe(true);
    expect(verifyVapiRequest(body, { "x-vapi-secret": secret }, bearer, now).ok).toBe(true);
  });

  it("rejects a wrong or missing secret", () => {
    expect(verifyVapiRequest(body, { authorization: "Bearer nope" }, bearer, now)).toEqual({
      ok: false,
      reason: "wrong secret",
    });
    expect(verifyVapiRequest(body, {}, bearer, now)).toEqual({ ok: false, reason: "missing secret" });
  });

  it("ignores X-Vapi-Signature", () => {
    expect(verifyVapiRequest(body, { "x-vapi-signature": secret }, bearer, now).ok).toBe(false);
  });
});

describe("hmac auth", () => {
  it("accepts a valid {timestamp}.{body} signature and says which format matched", () => {
    const headers = hmacHeaders(body.toString(), secret, now);
    expect(verifyVapiRequest(body, headers, hmac, now)).toEqual({ ok: true, hmacFormat: "timestamp.body" });
  });

  it("also accepts a signature of the bare body, base64, or with a sha256= prefix", () => {
    const digest = createHmac("sha256", secret).update(body).digest();
    const bare = { "x-signature": digest.toString("hex"), "x-timestamp": String(now) };
    expect(verifyVapiRequest(body, bare, hmac, now)).toEqual({ ok: true, hmacFormat: "body" });
    const base64 = { ...bare, "x-signature": `sha256=${digest.toString("base64")}` };
    expect(verifyVapiRequest(body, base64, hmac, now).ok).toBe(true);
  });

  it("rejects a wrong signature or a changed body", () => {
    const headers = hmacHeaders(body.toString(), "other-secret", now);
    expect(verifyVapiRequest(body, headers, hmac, now)).toMatchObject({ reason: "wrong signature" });
    const valid = hmacHeaders(body.toString(), secret, now);
    expect(verifyVapiRequest(Buffer.from("{}"), valid, hmac, now).ok).toBe(false);
  });

  it("rejects a timestamp older or newer than 5 minutes", () => {
    const old = now - MAX_SIGNATURE_AGE_MS - 1;
    expect(verifyVapiRequest(body, hmacHeaders(body.toString(), secret, old), hmac, now)).toMatchObject({
      reason: "stale",
    });
    const future = now + MAX_SIGNATURE_AGE_MS + 1;
    expect(verifyVapiRequest(body, hmacHeaders(body.toString(), secret, future), hmac, now).ok).toBe(false);
    const edge = now - MAX_SIGNATURE_AGE_MS;
    expect(verifyVapiRequest(body, hmacHeaders(body.toString(), secret, edge), hmac, now).ok).toBe(true);
  });

  it("reads a 10-digit timestamp as seconds", () => {
    const seconds = Math.floor(now / 1000);
    const signature = createHmac("sha256", secret).update(`${seconds}.${body}`).digest("hex");
    const headers = { "x-signature": signature, "x-timestamp": String(seconds) };
    expect(verifyVapiRequest(body, headers, hmac, now).ok).toBe(true);
  });

  it("rejects missing headers and a malformed timestamp", () => {
    expect(verifyVapiRequest(body, {}, hmac, now)).toMatchObject({ reason: "missing signature" });
    const headers = { "x-signature": "abc", "x-timestamp": "yesterday" };
    expect(verifyVapiRequest(body, headers, hmac, now)).toMatchObject({ reason: "bad timestamp" });
  });

  it("does not accept a bearer secret in hmac mode", () => {
    expect(verifyVapiRequest(body, { authorization: `Bearer ${secret}` }, hmac, now).ok).toBe(false);
  });
});
