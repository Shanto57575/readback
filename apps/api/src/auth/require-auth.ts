import type { Request, RequestHandler } from "express";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { readSessionId } from "./session.js";

export type AuthContext = { userId: string; restaurantId: string; readOnly: boolean };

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
      include: { user: { select: { id: true, restaurantId: true, readOnly: true } } },
    });
    if (!session) throw unauthenticated();

    if (session.expiresAt.getTime() <= Date.now()) {
      await prisma.session.deleteMany({ where: { id: sessionId } });
      throw unauthenticated();
    }

    const { id: userId, restaurantId, readOnly } = session.user;
    req.auth = { userId, restaurantId, readOnly };
    next();
  };
}

// Mounted after requireAuth: a read-only login (the public demo) may read but not change data.
export const blockReadOnlyWrites: RequestHandler = (req, _res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD" && getAuth(req).readOnly) {
    throw new HttpError(403, "READ_ONLY", "The demo account can't change this. Register your own restaurant to edit it.");
  }
  next();
};

// For handlers mounted after requireAuth.
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}
