import type { MenuResponse } from "@readback/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

export const MENU_QUERY_KEY = ["menu"] as const;

// The whole menu tree. Small, so it is fetched once and shared by every page that needs it.
export function useMenu() {
  return useQuery({
    queryKey: MENU_QUERY_KEY,
    queryFn: () => apiFetch<MenuResponse>("/api/menu"),
  });
}

export type MenuChange = {
  method: "POST" | "PATCH" | "DELETE";
  path: string; // under /api/menu, e.g. "/items/<id>/availability"
  body?: unknown;
};

// One mutation for every menu edit (availability, aliases, modifiers, import). The menu is small,
// so after any change it is simply fetched again.
export function useMenuChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: MenuChange) => apiFetch<unknown>(`/api/menu${path}`, { method, body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MENU_QUERY_KEY }),
  });
}
