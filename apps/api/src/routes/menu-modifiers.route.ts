import {
  SELECT_RANGE_MESSAGE,
  createGroupSchema,
  createModifierSchema,
  hasValidSelectRange,
  updateGroupSchema,
  updateModifierSchema,
} from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { HttpError } from "../errors.js";
import { translateDbError } from "../menu/db-errors.js";
import { groupSelect, modifierSelect } from "../menu/menu-tree.js";
import { assertOwnedItem, findOwnedGroup } from "../menu/owned.js";

// Mounted at /api/menu behind requireAuth. Groups and modifiers have no restaurantId of their
// own, so every query reaches it through the parent item.
export function createMenuModifiersRouter(prisma: PrismaClient): Router {
  const router = Router();
  addGroupRoutes(router, prisma);
  addModifierRoutes(router, prisma);
  return router;
}

function addGroupRoutes(router: Router, prisma: PrismaClient): void {
  router.post("/items/:id/groups", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const menuItemId = req.params.id;
    const data = createGroupSchema.parse(req.body);
    await assertOwnedItem(prisma, restaurantId, menuItemId);
    const { _max } = await prisma.modifierGroup.aggregate({
      where: { menuItemId, menuItem: { restaurantId } },
      _max: { position: true },
    });
    const group = await prisma.modifierGroup.create({
      data: { ...data, menuItemId, position: (_max.position ?? -1) + 1 },
      select: groupSelect,
    });
    res.status(201).json({ group });
  });

  router.patch("/groups/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { id } = req.params;
    const data = updateGroupSchema.parse(req.body);
    // The request may change only one end of the range, so check it against the stored group.
    const stored = await findOwnedGroup(prisma, restaurantId, id);
    if (!hasValidSelectRange({ ...stored, ...data })) {
      throw new HttpError(400, "VALIDATION_ERROR", SELECT_RANGE_MESSAGE);
    }
    const where = { id, menuItem: { restaurantId } };
    const query = prisma.modifierGroup.update({ where, data, select: groupSelect });
    res.json({ group: await translateDbError(query, "Modifier group") });
  });

  router.delete("/groups/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const where = { id: req.params.id, menuItem: { restaurantId } };
    await translateDbError(prisma.modifierGroup.delete({ where }), "Modifier group");
    res.status(204).end();
  });
}

function addModifierRoutes(router: Router, prisma: PrismaClient): void {
  router.post("/groups/:id/modifiers", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const groupId = req.params.id;
    const data = createModifierSchema.parse(req.body);
    await findOwnedGroup(prisma, restaurantId, groupId);
    const { _max } = await prisma.modifier.aggregate({
      where: { groupId, group: { menuItem: { restaurantId } } },
      _max: { position: true },
    });
    const modifier = await prisma.modifier.create({
      data: { ...data, groupId, position: (_max.position ?? -1) + 1 },
      select: modifierSelect,
    });
    res.status(201).json({ modifier });
  });

  router.patch("/modifiers/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const data = updateModifierSchema.parse(req.body);
    const where = { id: req.params.id, group: { menuItem: { restaurantId } } };
    const query = prisma.modifier.update({ where, data, select: modifierSelect });
    res.json({ modifier: await translateDbError(query, "Modifier") });
  });

  router.delete("/modifiers/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const where = { id: req.params.id, group: { menuItem: { restaurantId } } };
    await translateDbError(prisma.modifier.delete({ where }), "Modifier");
    res.status(204).end();
  });
}
