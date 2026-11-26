import { Router } from "express";
import { getAuth, requireAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";

// A small tenant-scoped route used to prove isolation: a user can only read their own restaurant.
// Asking for another restaurant's id returns 404 (not 403), so we don't confirm that it exists.
export function createRestaurantRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/api/restaurants/:id", requireAuth(prisma), async (req, res) => {
    const { restaurantId } = getAuth(req);
    const restaurant =
      req.params.id === restaurantId
        ? await prisma.restaurant.findUnique({ where: { id: restaurantId } })
        : null;
    if (!restaurant) throw new HttpError(404, "NOT_FOUND", "Restaurant not found");

    const { id, name, currency, timezone } = restaurant;
    res.json({ restaurant: { id, name, currency, timezone } });
  });

  return router;
}
