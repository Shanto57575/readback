import { ticketsQuerySchema, updateTicketSchema } from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { translateDbError } from "../menu/db-errors.js";
import { afterCursor, countForPage, newestFirst, pageWindow, toPage } from "./pagination.js";
import { toTicket } from "./read-mappers.js";

// Mounted at /api/tickets behind requireAuth: the mock kitchen.
export function createTicketsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = ticketsQuerySchema.parse(req.query);
    const where = { restaurantId, ...(query.status ? { status: query.status } : {}) };
    const [rows, total] = await Promise.all([
      prisma.kitchenTicket.findMany({ where: { ...where, ...afterCursor(query) }, orderBy: newestFirst, ...pageWindow(query) }),
      countForPage(query, () => prisma.kitchenTicket.count({ where })),
    ]);
    res.json(toPage(rows, query, toTicket, total));
  });

  router.patch("/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { status } = updateTicketSchema.parse(req.body);
    const query = prisma.kitchenTicket.update({ where: { id: req.params.id, restaurantId }, data: { status } });
    res.json({ ticket: toTicket(await translateDbError(query, "Ticket")) });
  });

  return router;
}
