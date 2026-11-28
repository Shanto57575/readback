import express, { Router } from "express";
import type { Logger } from "pino";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { checkOrder } from "../tools/check-order.js";
import { submitOrder, type ToolResult } from "../tools/submit-order.js";
import { capturePayload } from "./capture.js";
import { authenticateVapiRequest, parseJsonBody } from "./connection-auth.js";
import { toolCallsSchema } from "./payload.schema.js";

type Deps = { prisma: PrismaClient; logger: Logger; secretEncKey: Buffer; captureDir?: string };

// Vapi tool calls during a live call: check_order (validate + exact total, no ticket) and
// submit_order (validate + create or replace the call's ticket). The answer is always HTTP 200 with
// { results: [{ toolCallId, result }] } (or `error` instead of `result`): Vapi ignores any
// other status. Only auth failures and unreadable bodies get a 4xx.
export function createToolsRouter({ prisma, logger, secretEncKey, captureDir }: Deps): Router {
  const router = Router();
  const rawJson = express.raw({ type: () => true, limit: "1mb" });

  router.post("/api/vapi/:connectionId/tools", rawJson, async (req, res) => {
    const connection = await authenticateVapiRequest(prisma, secretEncKey, logger, req);
    const body = parseJsonBody(req);
    await capturePayload(captureDir, "tool-calls", body, logger);
    const parsed = toolCallsSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "BAD_PAYLOAD", "Expected a tool-calls message");

    const { call, toolCallList } = parsed.data.message;
    const { currency } = connection;

    const results: ToolResult[] = [];
    for (const toolCall of toolCallList) {
      const input = {
        restaurantId: connection.restaurantId,
        currency,
        providerCallId: call.id,
        toolCallId: toolCall.id,
        rawArguments: toolCall.function.arguments,
      };
      if (toolCall.function.name === "check_order") results.push(await checkOrder(prisma, input));
      else if (toolCall.function.name === "submit_order") results.push(await submitOrder(prisma, input));
      else results.push({ toolCallId: toolCall.id, error: `Unknown tool: ${toolCall.function.name}` });
    }
    res.json({ results });
  });

  return router;
}
