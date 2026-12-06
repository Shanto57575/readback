import type { RequestHandler } from "express";
import { HttpError } from "../errors.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Server-to-server callers (Vapi, phase 2) send no browser Origin; they authenticate differently.
const EXEMPT_PREFIXES = ["/api/webhooks/", "/api/vapi/"];

// CSRF protection: a browser always sends Origin on cross-site POSTs, and a forged request from
// another site carries that site's origin. Only our web app's origin may change data.
export function originCheck(webOrigin: string): RequestHandler {
  return (req, _res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();
    // Express matches routes case-insensitively, so /API/... reaches the same handlers.
    const path = req.path.toLowerCase();
    if (!path.startsWith("/api/")) return next();
    if (EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix))) return next();

    if (req.get("Origin") !== webOrigin) {
      throw new HttpError(403, "FORBIDDEN_ORIGIN", "Request origin is not allowed");
    }
    next();
  };
}
