import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The verifier must stay pure: same input, same output, no I/O. This reads the source files
// and fails if one of them imports another package or reaches for time, randomness or I/O.

const srcDir = new URL("../src/", import.meta.url);
const sources = readdirSync(srcDir)
  .filter((file) => file.endsWith(".ts"))
  .map((file) => ({ file, code: readFileSync(new URL(file, srcDir), "utf8") }));

const FORBIDDEN_CALLS = [
  /\bDate\.now\b/,
  /\bnew Date\b/,
  /\bMath\.random\b/,
  /\bfetch\s*\(/,
  /\bprocess\./,
  /\brequire\s*\(/,
  /\bimport\s*\(/,
];

describe("verifier purity", () => {
  it("found the source files", () => {
    expect(sources.map((source) => source.file)).toContain("verifyCall.ts");
  });

  it.each(sources)("$file only imports files of its own package", ({ code }) => {
    const imports = [...code.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map((match) => match[1]);
    for (const path of imports) expect(path).toMatch(/^\.\/[\w.-]+\.js$/);
  });

  it.each(sources)("$file uses no clock, randomness or I/O", ({ code }) => {
    for (const pattern of FORBIDDEN_CALLS) expect(code).not.toMatch(pattern);
  });
});
