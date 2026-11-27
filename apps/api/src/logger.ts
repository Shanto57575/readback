import { pino, type Logger } from "pino";

// Never log secrets, cookies or auth headers (CLAUDE.md rule 10).
const REDACT_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  "req.headers['x-vapi-secret']",
  "req.headers['x-signature']",
  "res.headers['set-cookie']",
];

export function createLogger(nodeEnv: string): Logger {
  return pino({
    level: nodeEnv === "test" ? "silent" : "info",
    redact: { paths: REDACT_PATHS, censor: "[redacted]" },
  });
}
