import {
  aliasSchema,
  availabilitySchema,
  createItemSchema,
  menuImportSchema,
  updateItemSchema,
} from "@readback/shared";
import { Router } from "express";
import { getAuth } from "../auth/require-auth.js";
import type { PrismaClient } from "../db.js";
import { duplicateAlias, duplicateItem, translateDbError } from "../menu/db-errors.js";
import { importMenu } from "../menu/import-menu.js";
import { aliasSelect, itemSelect, loadMenuTree } from "../menu/menu-tree.js";
import { assertItemNameFree, assertOwnedItem, normalizeName } from "../menu/owned.js";

// Mounted at /api/menu behind requireAuth. Every query filters by the session's restaurantId.
export function createMenuItemsRouter(prisma: PrismaClient): Router {
  const router = Router();
  addTreeRoutes(router, prisma);
  addItemRoutes(router, prisma);
  addAliasRoutes(router, prisma);
  return router;
}

function addTreeRoutes(router: Router, prisma: PrismaClient): void {
  router.get("/", async (req, res) => {
    res.json(await loadMenuTree(prisma, getAuth(req).restaurantId));
  });

  // Replaces the whole menu with the contents of a menu file.
  router.post("/import", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const menu = menuImportSchema.parse(req.body);
    await translateDbError(importMenu(prisma, restaurantId, menu), "Menu", duplicateItem);
    res.json(await loadMenuTree(prisma, restaurantId));
  });
}

function addItemRoutes(router: Router, prisma: PrismaClient): void {
  router.post("/items", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const data = createItemSchema.parse(req.body);
    await assertItemNameFree(prisma, restaurantId, data.name);
    const { _max } = await prisma.menuItem.aggregate({
      where: { restaurantId },
      _max: { position: true },
    });
    const query = prisma.menuItem.create({
      data: { ...data, restaurantId, position: (_max.position ?? -1) + 1 },
      select: itemSelect,
    });
    res.status(201).json({ item: await translateDbError(query, "Menu item", duplicateItem) });
  });

  router.patch("/items/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const { id } = req.params;
    const data = updateItemSchema.parse(req.body);
    if (data.name !== undefined) {
      await assertOwnedItem(prisma, restaurantId, id);
      await assertItemNameFree(prisma, restaurantId, data.name, id);
    }
    const query = prisma.menuItem.update({ where: { id, restaurantId }, data, select: itemSelect });
    res.json({ item: await translateDbError(query, "Menu item", duplicateItem) });
  });

  router.patch("/items/:id/availability", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const data = availabilitySchema.parse(req.body);
    const where = { id: req.params.id, restaurantId };
    const query = prisma.menuItem.update({ where, data, select: itemSelect });
    res.json({ item: await translateDbError(query, "Menu item") });
  });

  router.delete("/items/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = prisma.menuItem.delete({ where: { id: req.params.id, restaurantId } });
    await translateDbError(query, "Menu item");
    res.status(204).end();
  });
}

function addAliasRoutes(router: Router, prisma: PrismaClient): void {
  router.post("/items/:id/aliases", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const menuItemId = req.params.id;
    const { alias } = aliasSchema.parse(req.body);
    await assertOwnedItem(prisma, restaurantId, menuItemId);
    const query = prisma.menuAlias.create({
      data: { restaurantId, menuItemId, alias, normalized: normalizeName(alias) },
      select: aliasSelect,
    });
    res.status(201).json({ alias: await translateDbError(query, "Alias", duplicateAlias) });
  });

  router.delete("/aliases/:id", async (req, res) => {
    const { restaurantId } = getAuth(req);
    const query = prisma.menuAlias.delete({ where: { id: req.params.id, restaurantId } });
    await translateDbError(query, "Alias");
    res.status(204).end();
  });
}
