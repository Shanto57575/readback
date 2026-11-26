import { randomBytes } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import type { PrismaClient } from "../db.js";

export const SESSION_COOKIE = "rb_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type NewSession = { id: string; expiresAt: Date };

// 32 random bytes as hex: 256 bits, impossible to guess.
export function newSessionId(): string {
  return randomBytes(32).toString("hex");
}

export async function createSession(
  prisma: PrismaClient,
  userId: string,
  now: Date = new Date(),
): Promise<NewSession> {
  const session = { id: newSessionId(), expiresAt: new Date(now.getTime() + SESSION_TTL_MS) };
  await prisma.session.create({ data: { ...session, userId } });
  return session;
}

// httpOnly: page scripts cannot read it. SameSite=Lax: not sent on cross-site POSTs.
// Secure in production: only sent over HTTPS. Signed with SESSION_SECRET: tampering is detected.
export function sessionCookieOptions(isProduction: boolean): CookieOptions {
  return { httpOnly: true, sameSite: "lax", secure: isProduction, signed: true, path: "/" };
}

export function setSessionCookie(res: Response, session: NewSession, isProduction: boolean): void {
  res.cookie(SESSION_COOKIE, session.id, {
    ...sessionCookieOptions(isProduction),
    expires: session.expiresAt,
  });
}

export function clearSessionCookie(res: Response, isProduction: boolean): void {
  res.clearCookie(SESSION_COOKIE, sessionCookieOptions(isProduction));
}

// The session id from the signed cookie, or undefined if missing or tampered with.
export function readSessionId(req: Request): string | undefined {
  const value: unknown = req.signedCookies?.[SESSION_COOKIE];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
