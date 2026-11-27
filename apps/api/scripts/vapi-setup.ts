import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { parseEncKey } from "../src/crypto/secret-box.js";
import { createPrismaClient } from "../src/db.js";
import { loadVerifierMenu } from "../src/menu/verifier-menu.js";
import { buildAssistantConfig, TRANSCRIBERS, type TranscriberLabel } from "../src/vapi/assistant-config.js";
import { ensureVapiConnection } from "../src/vapi/ensure-connection.js";
import { vapiRequest } from "../src/vapi/vapi-api.js";

// pnpm vapi:setup [--transcriber en|T1|T2] [--email <owner>]
// Creates the restaurant's Vapi assistant (or updates the one already linked) from the menu in
// the database, pointing its webhook and tool at PUBLIC_API_URL. Run it again after the menu,
// the tunnel URL or the transcriber changes. The shared secret and private key are never printed.

const USAGE = `Usage: pnpm vapi:setup [--transcriber ${Object.keys(TRANSCRIBERS).join("|")}] [--email <owner>]`;

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { transcriber: { type: "string", default: "en" }, email: { type: "string" } } });
  const transcriber = values.transcriber as TranscriberLabel;
  if (!(transcriber in TRANSCRIBERS)) throw new Error(USAGE);

  if (existsSync(".env")) process.loadEnvFile(".env");
  const { DATABASE_URL, SECRET_ENC_KEY, VAPI_PRIVATE_KEY, PUBLIC_API_URL } = process.env;
  if (!DATABASE_URL || !SECRET_ENC_KEY) throw new Error("DATABASE_URL and SECRET_ENC_KEY must be set in apps/api/.env");
  if (!VAPI_PRIVATE_KEY) throw new Error("VAPI_PRIVATE_KEY must be set in apps/api/.env");
  if (!PUBLIC_API_URL?.startsWith("https://")) throw new Error("PUBLIC_API_URL must be the public https tunnel URL");
  const publicApiUrl = PUBLIC_API_URL.replace(/\/+$/, "");

  const prisma = createPrismaClient(DATABASE_URL);
  try {
    const email = values.email ?? "demo@readback.local";
    const user = await prisma.user.findUnique({ where: { email }, include: { restaurant: true } });
    if (!user) throw new Error(`No user ${email}. Run pnpm db:seed first.`);
    const connection = await ensureVapiConnection(prisma, user.restaurantId, parseEncKey(SECRET_ENC_KEY));
    if (connection.authMode !== "bearer") throw new Error("vapi:setup only supports bearer connections");

    const config = buildAssistantConfig({
      restaurantName: user.restaurant.name,
      currency: user.restaurant.currency,
      menu: await loadVerifierMenu(prisma, user.restaurantId),
      webhookUrl: `${publicApiUrl}/api/webhooks/vapi/${connection.id}`,
      toolUrl: `${publicApiUrl}/api/vapi/${connection.id}/tools`,
      secret: connection.secret,
      transcriber,
    });

    const stored = await prisma.providerConnection.findUniqueOrThrow({ where: { id: connection.id } });
    const assistant = stored.assistantId
      ? await vapiRequest<{ id: string }>(VAPI_PRIVATE_KEY, "PATCH", `/assistant/${stored.assistantId}`, config)
      : await vapiRequest<{ id: string }>(VAPI_PRIVATE_KEY, "POST", "/assistant", config);
    await prisma.providerConnection.update({ where: { id: connection.id }, data: { assistantId: assistant.id } });

    console.log(`${stored.assistantId ? "Updated" : "Created"} assistant ${assistant.id} (transcriber ${transcriber}).`);
    console.log(`Webhook: ${publicApiUrl}/api/webhooks/vapi/${connection.id}`);
    console.log(`Put this in apps/web/.env: VITE_VAPI_ASSISTANT_ID="${assistant.id}"`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
