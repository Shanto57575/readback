import { z } from "zod";

// Request and responses of /api/connections/vapi.

export const createConnectionSchema = z.object({
  authMode: z.enum(["bearer", "hmac"]).default("bearer"),
  assistantId: z.string().trim().min(1).max(200).optional(),
});

export type CreateConnectionInput = z.input<typeof createConnectionSchema>;

export type ConnectionResponse = {
  connection: { id: string; provider: string; authMode: "bearer" | "hmac"; assistantId: string | null };
  webhookUrl: string; // paste into the Vapi assistant's Server URL
  toolUrl: string; // paste into the submit_order tool's server URL
};

// Only POST returns the secret, once. It is never readable again.
export type CreateConnectionResponse = ConnectionResponse & { secret: string };
