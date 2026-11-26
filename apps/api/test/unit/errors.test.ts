import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorHandler, HttpError, notFoundHandler } from "../../src/errors.js";

// A tiny app with routes that fail in each way the error handler must cover.
function appWithFailingRoutes() {
  const app = express();
  app.use(express.json());
  app.post("/zod", (req) => {
    z.object({ name: z.string() }).parse(req.body);
  });
  app.get("/http-error", () => {
    throw new HttpError(409, "CONFLICT", "Already exists");
  });
  app.get("/crash", () => {
    throw new Error("secret internal detail");
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe("errorHandler", () => {
  const app = appWithFailingRoutes();

  it("turns a Zod error into 400 VALIDATION_ERROR", async () => {
    const res = await request(app).post("/zod").send({ name: 42 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.message).toContain("name");
  });

  it("uses the status and code of an HttpError", async () => {
    const res = await request(app).get("/http-error");
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: "CONFLICT", message: "Already exists" } });
  });

  it("hides internal errors behind a generic 500", async () => {
    const res = await request(app).get("/crash");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/zod")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });

  it("returns 404 NOT_FOUND for unknown routes", async () => {
    const res = await request(app).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
