import { ticketsQuerySchema, updateTicketSchema } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { translateDbError } from "../menu/db-errors.js";
import { afterCursor, newestFirst, toPage } from "./pagination.js";
import { toTicket } from "./read-mappers.js";

// Mounted at /api/tickets behind requireAuth: the mock kitchen.
export function createTicketsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { cursor, limit, status } = ticketsQuerySchema.parse(req.query);
    const rows = await prisma.kitchenTicket.findMany({
      where: { restaurantId, ...(status ? { status } : {}), ...afterCursor(cursor) },
      orderBy: newestFirst,
      take: limit + 1,
    });
    res.json(toPage(rows, limit, toTicket));
  });

  router.patch("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { status } = updateTicketSchema.parse(req.body);
    const query = prisma.kitchenTicket.update({ where: { id: req.params.id, restaurantId }, data: { status } });
    res.json({ ticket: toTicket(await translateDbError(query, "Ticket")) });
  });

  return router;
}
