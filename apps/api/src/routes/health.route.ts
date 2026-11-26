import { Router } from "express";

// `pingDatabase` runs `SELECT 1`. It is passed in so tests can simulate a database outage.
export function createHealthRouter(pingDatabase: () => Promise<unknown>): Router {
  const router = Router();

  router.get("/api/health", async (req, res) => {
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
