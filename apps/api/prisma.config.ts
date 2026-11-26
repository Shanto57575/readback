import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env by itself. Load it with Node's built-in loader, but only when the
// URL is not already set (CI and the test setup pass DIRECT_URL in the environment).
if (!process.env.DIRECT_URL && existsSync(".env")) {
  process.loadEnvFile(".env");
}

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/migrations",
    // Prisma 7 runs this only via `prisma db seed` (no longer after migrate dev/reset).
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // The CLI (migrations) uses the direct, non-pooled Neon URL. The app uses DATABASE_URL.
    // `?? ""` instead of env() so `prisma generate` works without a database URL.
    url: process.env.DIRECT_URL ?? "",
  },
});
