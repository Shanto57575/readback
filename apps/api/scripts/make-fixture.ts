import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { sanitizeCapture } from "../src/vapi/sanitize-capture.js";

// Copies one captured Vapi body into test/fixtures/vapi/captured/<name>.json, with URLs and
// account ids replaced (see sanitize-capture.ts). Read the result before committing it.
// Usage: pnpm make-fixture .captures/<file>.json <name>

const [source, name] = process.argv.slice(2);
if (!source || !name || !/^[a-z0-9-]+$/.test(name)) {
  console.error("Usage: pnpm make-fixture <capture-file> <fixture-name (a-z, 0-9, -)>");
  process.exit(1);
}

const captured = JSON.parse(await readFile(source, "utf8")) as unknown;
const fixture = {
  _fixture: `captured from a real Vapi web call (${path.basename(source).slice(0, 10)}); URLs and account ids replaced`,
  ...(sanitizeCapture(captured) as Record<string, unknown>),
};
const target = new URL(`../test/fixtures/vapi/captured/${name}.json`, import.meta.url);
await mkdir(new URL(".", target), { recursive: true });
await writeFile(target, `${JSON.stringify(fixture, null, 1)}\n`);
console.log(`wrote test/fixtures/vapi/captured/${name}.json`);
