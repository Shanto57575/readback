import { z } from "zod";

// Every environment variable the API reads at runtime. Startup fails fast if one is missing.
// DIRECT_URL is only used by the Prisma CLI (prisma.config.ts), so it is not listed here.
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  WEB_ORIGIN: z.url({ protocol: /^https?$/ }),
  SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Encrypts provider secrets at rest (AES-256-GCM): 32 bytes as hex.
  SECRET_ENC_KEY: z.string().regex(/^[0-9a-f]{64}$/i, "must be 64 hex characters (32 bytes)"),
  // Public base URL Vapi uses to reach this API (a tunnel or Render). Empty means not set.
  // Shows the dashboard's "Simulate call" button (dev and demos only).
  DEMO_MODE: z
    .enum(["true", "false", ""])
    .default("false")
    .transform((value) => value === "true"),
  // Live test calls stop for the day once Vapi costs reach this many US dollars.
  VOICE_DAILY_BUDGET_USD: z.coerce.number().min(0).max(1000).default(1),
  // Server-side Vapi API key (recordings, reconciliation). Never sent to the browser.
  VAPI_PRIVATE_KEY: z.preprocess((value) => (value === "" ? undefined : value), z.string().optional()),
  // Dev only: a folder where every authenticated Vapi request body is saved (for fixtures).
  VAPI_CAPTURE_DIR: z.preprocess((value) => (value === "" ? undefined : value), z.string().optional()),
  PUBLIC_API_URL: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url({ protocol: /^https?$/ }).optional(),
  ),
});

export type Env = z.infer<typeof envSchema>;

// Without PUBLIC_API_URL the URLs we hand out point at this machine, which is right for tests.
export function publicApiUrlOf(env: Pick<Env, "PUBLIC_API_URL" | "PORT">): string {
  return (env.PUBLIC_API_URL ?? `http://localhost:${env.PORT}`).replace(/\/+$/, "");
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  - ${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid environment variables:\n${problems.join("\n")}`);
  }
  return result.data;
}
