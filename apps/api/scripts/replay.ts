import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { decryptSecret, encryptSecret, generateSecret, parseEncKey } from "../src/crypto/secret-box.js";
import { createPrismaClient, type PrismaClient } from "../src/db.js";
import { buildReplayRequest } from "../src/vapi/replay-request.js";

// pnpm replay <fixture.json | fixture name> [--call-id <id>] [--email <owner>] [--url <api base>]
// POSTs a Vapi fixture to the local API with valid auth, using the dev database (.env).
// The restaurant's connection is read from the database (and created if missing); the secret
// is decrypted here and never printed.

const USAGE = "Usage: pnpm replay <fixture.json | name> [--call-id <id>] [--email <owner>] [--url <api base>]";
const FIXTURE_DIR = path.resolve(import.meta.dirname, "../test/fixtures/vapi");

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "call-id": { type: "string" }, email: { type: "string" }, url: { type: "string" } },
  });
  const fixture = positionals[0];
  if (!fixture) throw new Error(USAGE);

  if (existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, SECRET_ENC_KEY, PORT } = process.env;
  if (!DATABASE_URL || !SECRET_ENC_KEY) throw new Error("DATABASE_URL and SECRET_ENC_KEY must be set in apps/api/.env");
  const encKey = parseEncKey(SECRET_ENC_KEY);

  const payload: unknown = JSON.parse(readFileSync(resolveFixture(fixture), "utf8"));
  const prisma = createPrismaClient(DATABASE_URL);
  try {
    const connection = await loadConnection(prisma, values.email ?? "demo@readback.local", encKey);
    const baseUrl = values.url ?? `http://localhost:${PORT ?? 4000}`;
    const request = buildReplayRequest(payload, connection, baseUrl, Date.now(), values["call-id"]);

    const started = performance.now();
    const res = await fetch(request.url, { method: "POST", headers: request.headers, body: request.body });
    const ms = Math.round(performance.now() - started);
    console.log(`POST ${new URL(request.url).pathname} -> ${res.status} in ${ms} ms`);
    console.log(await res.text());
    if (!res.ok) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

// An existing path (relative to where pnpm was run), or a name from test/fixtures/vapi.
function resolveFixture(arg: string): string {
  const fromCaller = path.resolve(process.env.INIT_CWD ?? process.cwd(), arg);
  if (existsSync(fromCaller)) return fromCaller;
  const byName = path.join(FIXTURE_DIR, arg.endsWith(".json") ? arg : `${arg}.json`);
  if (existsSync(byName)) return byName;
  throw new Error(`Fixture not found: ${arg}`);
}

async function loadConnection(prisma: PrismaClient, email: string, encKey: Buffer) {
  const user = await prisma.user.findUnique({ where: { email }, select: { restaurantId: true } });
  if (!user) throw new Error(`No user ${email}. Run pnpm db:seed first.`);
  const { restaurantId } = user;

  const existing = await prisma.providerConnection.findUnique({ where: { restaurantId } });
  if (existing) {
    return { id: existing.id, authMode: existing.authMode, secret: decryptSecret(existing.secretEncrypted, encKey) };
  }
  const secret = generateSecret();
  const created = await prisma.providerConnection.create({
    data: { restaurantId, secretEncrypted: encryptSecret(secret, encKey) },
  });
  console.log(`Created a Vapi connection for ${email} (${created.id}).`);
  return { id: created.id, authMode: created.authMode, secret };
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
