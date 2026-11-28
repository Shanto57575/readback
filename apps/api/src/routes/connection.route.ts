import {
  createConnectionSchema,
  type ConnectionResponse,
  type CreateConnectionResponse,
} from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import { encryptSecret, generateSecret } from "../crypto/secret-box.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";

type Deps = { prisma: PrismaClient; secretEncKey: Buffer; publicApiUrl: string };

type ConnectionRow = {
  id: string;
  provider: string;
  authMode: "bearer" | "hmac";
  assistantId: string | null;
};

const connectionSelect = { id: true, provider: true, authMode: true, assistantId: true } as const;

// Mounted at /api/connections behind requireAuth. One Vapi connection per restaurant.
export function createConnectionRouter({ prisma, secretEncKey, publicApiUrl }: Deps): Router {
  const router = Router();

  const toResponse = (connection: ConnectionRow): ConnectionResponse => ({
    connection,
    webhookUrl: `${publicApiUrl}/api/webhooks/vapi/${connection.id}`,
    toolUrl: `${publicApiUrl}/api/vapi/${connection.id}/tools`,
  });

  router.get("/vapi", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const connection = await prisma.providerConnection.findUnique({
      where: { restaurantId },
      select: connectionSelect,
    });
    if (!connection) throw new HttpError(404, "NOT_FOUND", "No Vapi connection yet");
    res.json(toResponse(connection));
  });

  // Creates the connection, or replaces its secret (the old secret stops working at once). A
  // linked assistant stays linked; after a rotation, run vapi:setup so Vapi sends the new secret.
  router.post("/vapi", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { authMode } = createConnectionSchema.parse(req.body ?? {});
    const secret = generateSecret();
    const data = { authMode, secretEncrypted: encryptSecret(secret, secretEncKey) };

    const existing = await prisma.providerConnection.findUnique({ where: { restaurantId } });
    const connection = existing
      ? await prisma.providerConnection.update({ where: { restaurantId }, data, select: connectionSelect })
      : await prisma.providerConnection.create({ data: { ...data, restaurantId }, select: connectionSelect });

    const body: CreateConnectionResponse = { ...toResponse(connection), secret };
    // The secret is in this response only: no cache may keep a copy.
    res.set("Cache-Control", "no-store").status(existing ? 200 : 201).json(body);
  });

  return router;
}
