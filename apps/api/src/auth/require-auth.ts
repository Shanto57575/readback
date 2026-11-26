import type { Request, RequestHandler } from "express";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { readSessionId } from "./session.js";

export type AuthContext = { userId: string; restaurantId: string };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const unauthenticated = () => new HttpError(401, "UNAUTHENTICATED", "Not logged in");

// Loads the session from the cookie. The restaurantId always comes from here, never from the body.
export function requireAuth(prisma: PrismaClient): RequestHandler {
  return async (req, _res, next) => {
    const sessionId = readSessionId(req);
    if (!sessionId) throw unauthenticated();

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: { select: { id: true, restaurantId: true } } },
    });
    if (!session) throw unauthenticated();

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.session.deleteMany({ where: { id: sessionId } });
      throw unauthenticated();
    }

    req.auth = { userId: session.user.id, restaurantId: session.user.restaurantId };
    next();
  };
}

// For handlers mounted after requireAuth.
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}
