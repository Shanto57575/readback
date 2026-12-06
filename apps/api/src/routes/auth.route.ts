import { loginSchema, registerSchema } from "@readback/shared";
import { Router } from "express";
import { getDummyHash, hashPassword, verifyPassword } from "../auth/password.js";
import { refuseIfLimited, type AppLimiters } from "../auth/rate-limit.js";
import {
  clearSessionCookie,
  createSession,
  readSessionId,
  setSessionCookie,
} from "../auth/session.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { Prisma } from "../generated/prisma/client.js";
import { toMeResponse } from "./me.route.js";

type Deps = { prisma: PrismaClient; isProduction: boolean; limiters: AppLimiters };

export function createAuthRouter({ prisma, isProduction, limiters }: Deps): Router {
  const router = Router();

  // Creates the restaurant (tenant) and its owner in one transaction, then logs the owner in.
  router.post("/api/auth/register", async (req, res) => {
    const input = registerSchema.parse(req.body);
    const ip = req.ip ?? "unknown";
    refuseIfLimited(res, [[limiters.registersPerIp, ip]]);
    limiters.registersPerIp.hit(ip);
    const passwordHash = await hashPassword(input.password);

    const user = await prisma
      .$transaction(async (tx) => {
        const restaurant = await tx.restaurant.create({
          data: { name: input.restaurantName, currency: input.currency, timezone: input.timezone },
        });
        return tx.user.create({
          data: { email: input.email, passwordHash, restaurantId: restaurant.id },
          include: { restaurant: true },
        });
      })
      .catch(rethrowEmailTaken);

    setSessionCookie(res, await createSession(prisma, user.id), isProduction);
    res.status(201).json(toMeResponse(user));
  });

  router.post("/api/auth/login", async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const ip = req.ip ?? "unknown";
    refuseIfLimited(res, [
      [limiters.loginsPerIp, ip],
      [limiters.loginFailuresPerEmail, email],
    ]);
    limiters.loginsPerIp.hit(ip);
    const user = await prisma.user.findUnique({ where: { email }, include: { restaurant: true } });

    // Always run one hash check so unknown emails are not faster than wrong passwords.
    const passwordOk = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password);
    if (!user || !passwordOk) {
      limiters.loginFailuresPerEmail.hit(email);
      throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
    }

    setSessionCookie(res, await createSession(prisma, user.id), isProduction);
    res.json(toMeResponse(user));
  });

  // Deletes the session row, so the old cookie stops working even if someone kept a copy.
  router.post("/api/auth/logout", async (req, res) => {
    const sessionId = readSessionId(req);
    if (sessionId) await prisma.session.deleteMany({ where: { id: sessionId } });
    clearSessionCookie(res, isProduction);
    res.status(204).end();
  });

  return router;
}

// P2002 = unique constraint failed; the only unique field we write here is User.email.
function rethrowEmailTaken(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists");
  }
  throw err;
}
