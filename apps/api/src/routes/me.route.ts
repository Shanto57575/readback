import type { MeResponse } from "@readback/shared";
import { Router } from "express";
import { getAuth, requireAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";

type UserWithRestaurant = {
  id: string;
  email: string;
  readOnly: boolean;
  restaurant: { id: string; name: string; currency: string; timezone: string };
};

// Only these fields leave the API: never the password hash.
export function toMeResponse(user: UserWithRestaurant): MeResponse {
  const { restaurant } = user;
  return {
    user: { id: user.id, email: user.email, readOnly: user.readOnly },
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      currency: restaurant.currency,
      timezone: restaurant.timezone,
    },
  };
}

export function createMeRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/api/me", requireAuth(prisma), async (req, res) => {
    const { userId, restaurantId } = getAuth(req);
    const user = await prisma.user.findFirst({
      where: { id: userId, restaurantId },
      include: { restaurant: true },
    });
    if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Not logged in");
    res.json(toMeResponse(user));
  });

  return router;
}
