import { z } from "zod";

// Request and responses of /api/connections/vapi.

// No assistantId here: only the server links an assistant (pnpm vapi:setup). A client-chosen id
// would let any account pull another restaurant's calls and recordings through our Vapi key.
export const createConnectionSchema = z.object({
  authMode: z.enum(["bearer", "hmac"]).default("bearer"),
});

export type CreateConnectionInput = z.input<typeof createConnectionSchema>;

export type ConnectionResponse = {
  connection: { id: string; provider: string; authMode: "bearer" | "hmac"; assistantId: string | null };
  webhookUrl: string; // paste into the Vapi assistant's Server URL
  toolUrl: string; // paste into the submit_order tool's server URL
};

// Only POST returns the secret, once. It is never readable again.
export type CreateConnectionResponse = ConnectionResponse & { secret: string };
