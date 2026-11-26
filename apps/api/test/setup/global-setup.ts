import { execSync } from "node:child_process";
import { loadTestEnv } from "./test-env.js";

// Runs once before the database tests: check the target, then apply committed migrations.
export default function setup(): void {
  loadTestEnv();
  execSync("pnpm exec prisma migrate deploy", { stdio: "inherit", env: process.env });
}
