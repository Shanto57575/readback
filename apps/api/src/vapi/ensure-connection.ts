import { decryptSecret, encryptSecret, generateSecret } from "../crypto/secret-box.js";
import type { PrismaClient } from "../db.js";
import type { ReplayConnection } from "./replay-request.js";

// The restaurant's Vapi connection with its secret in plain text, created (bearer) if missing.
// Only for sending our own simulated traffic (`pnpm replay`, demo mode); never sent anywhere else.
export async function ensureVapiConnection(
  prisma: PrismaClient,
  restaurantId: string,
  encKey: Buffer,
): Promise<ReplayConnection & { created: boolean }> {
  const existing = await prisma.providerConnection.findUnique({ where: { restaurantId } });
  if (existing) {
    const secret = decryptSecret(existing.secretEncrypted, encKey);
    return { id: existing.id, authMode: existing.authMode, secret, created: false };
  }
  const secret = generateSecret();
  const created = await prisma.providerConnection.create({
    data: { restaurantId, secretEncrypted: encryptSecret(secret, encKey) },
  });
  return { id: created.id, authMode: created.authMode, secret, created: true };
}
