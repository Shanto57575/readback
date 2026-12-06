// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Header = { key: string; value: string };
type VercelConfig = { headers: { source: string; headers: Header[] }[] };

// vercel.json only takes effect on Vercel, so check the parts that matter here.
const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as VercelConfig;
const [pageRule] = config.headers;
const header = (key: string) => pageRule?.headers.find((h) => h.key === key)?.value;

describe("vercel.json security headers", () => {
  it("apply to pages but not to /api (the API sends its own)", () => {
    const matcher = new RegExp(`^${pageRule!.source}$`);
    expect(matcher.test("/")).toBe(true);
    expect(matcher.test("/findings")).toBe(true);
    expect(matcher.test("/assets/index.js")).toBe(true);
    expect(matcher.test("/api/me")).toBe(false);
  });

  it("forbid framing the app (clickjacking on the review buttons)", () => {
    expect(header("X-Frame-Options")).toBe("DENY");
    expect(header("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("keep the microphone for test calls and block other device APIs", () => {
    expect(header("Permissions-Policy")).toContain("microphone=(self)");
    expect(header("Permissions-Policy")).toContain("camera=()");
    expect(header("X-Content-Type-Options")).toBe("nosniff");
  });
});
