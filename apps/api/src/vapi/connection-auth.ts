import type { Request } from "express";
import type { Logger } from "pino";
import { decryptSecret } from "../crypto/secret-box.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { vapiAdapter } from "./adapter.js";

export type AuthenticatedConnection = { id: string; restaurantId: string; currency: string };

// Shared by the webhook and the tool route: find the connection named in the URL and check
// the request was signed with its secret. Unknown connection: 404. Bad auth: 401.
// The tenant always comes from the connection row, never from the payload.
export async function authenticateVapiRequest(
  prisma: PrismaClient,
  secretEncKey: Buffer,
  logger: Logger,
  req: Request,
): Promise<AuthenticatedConnection> {
  const connection = await prisma.providerConnection.findUnique({
    where: { id: String(req.params.connectionId) },
    // The currency comes along so the tool route needs no extra round trip.
    select: {
      id: true,
      restaurantId: true,
      authMode: true,
      secretEncrypted: true,
      restaurant: { select: { currency: true } },
    },
  });
  if (!connection) throw new HttpError(404, "NOT_FOUND", "Unknown connection");

  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const secret = decryptSecret(connection.secretEncrypted, secretEncKey);
  const result = vapiAdapter.verifyRequest(rawBody, req.headers, { authMode: connection.authMode, secret }, Date.now());
  if (!result.ok) {
    // The reason only (e.g. "stale"); never the headers or the secret.
    logger.warn({ connectionId: connection.id, reason: result.reason }, "rejected Vapi request");
    throw new HttpError(401, "UNAUTHENTICATED", "Invalid credentials");
  }
  if (result.hmacFormat) logger.info({ hmacFormat: result.hmacFormat }, "HMAC format matched");
  return { id: connection.id, restaurantId: connection.restaurantId, currency: connection.restaurant.currency };
}

// The raw body as JSON, or a 400.
export function parseJsonBody(req: Request): unknown {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new HttpError(400, "BAD_REQUEST", "Expected a JSON body");
  }
  try {
    return JSON.parse(req.body.toString("utf8"));
  } catch {
    throw new HttpError(400, "BAD_REQUEST", "Malformed JSON");
  }
}
