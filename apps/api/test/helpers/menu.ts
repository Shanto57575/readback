import type { MenuGroupResponse, MenuItemResponse, MenuResponse } from "@readback/shared";
import { TEST_WEB_ORIGIN, type Agent } from "./app.js";

type Method = "post" | "patch" | "delete";

// A mutating request as the web app would send it (with its Origin).
export function mutate(agent: Agent, method: Method, path: string, body?: object) {
  return agent[method](`/api/menu${path}`).set("Origin", TEST_WEB_ORIGIN).send(body);
}

export async function getMenu(agent: Agent): Promise<MenuResponse> {
  const res = await agent.get("/api/menu");
  if (res.status !== 200) throw new Error(`GET /api/menu failed: ${res.status}`);
  return res.body as MenuResponse;
}

export async function createItem(agent: Agent, name: string): Promise<MenuItemResponse> {
  const body = { name, category: "Test", basePrice: 1000 };
  const res = await mutate(agent, "post", "/items", body);
  if (res.status !== 201) throw new Error(`create item failed: ${JSON.stringify(res.body)}`);
  return (res.body as { item: MenuItemResponse }).item;
}

export async function createGroup(agent: Agent, itemId: string): Promise<MenuGroupResponse> {
  const res = await mutate(agent, "post", `/items/${itemId}/groups`, { name: "Size" });
  if (res.status !== 201) throw new Error(`create group failed: ${JSON.stringify(res.body)}`);
  return (res.body as { group: MenuGroupResponse }).group;
}
