import { Router } from "express";

// Both checks answer at the root (a pinger calls Render directly) and under /api (the web app
// reaches the API through Vercel's /api rewrite). Neither needs a login, and neither is rate
// limited: limits are attached to single routes, never to the whole app.
export const LIVENESS_PATHS = ["/health", "/api/health"];
const DEEP_PATHS = ["/health/deep", "/api/health/deep"];

// `pingDatabase` runs `SELECT 1`. It is passed in so tests can simulate a database outage.
export function createHealthRouter(pingDatabase: () => Promise<unknown>): Router {
  const router = Router();

  // Is the process up? No database or Vapi call, so it answers at once: this is what a keep-awake
  // pinger and Render's health check hit.
  router.get(LIVENESS_PATHS, (_req, res) => {
    res.json({ ok: true });
  });

  // Can the process reach the database? One `SELECT 1`.
  router.get(DEEP_PATHS, async (req, res) => {
    try {
      await pingDatabase();
      res.json({ ok: true, db: "up" });
    } catch (err) {
      req.log?.error({ err }, "health check: database unreachable");
      res.status(503).json({ ok: false, db: "down" });
    }
  });

  return router;
}
