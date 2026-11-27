import type { MenuResponse } from "@readback/shared";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";

export const MENU_QUERY_KEY = ["menu"] as const;

// The whole menu tree. Small, so it is fetched once and shared by every page that needs it.
export function useMenu() {
  return useQuery({
    queryKey: MENU_QUERY_KEY,
    queryFn: () => apiFetch<MenuResponse>("/api/menu"),
  });
}
