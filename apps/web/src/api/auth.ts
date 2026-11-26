import type { LoginInput, MeResponse, RegisterInput } from "@readback/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "./client";

export const ME_QUERY_KEY = ["me"] as const;

// The logged-in user, or null when there is no session (401 is not an error here).
export async function fetchMe(): Promise<MeResponse | null> {
  try {
    return await apiFetch<MeResponse>("/api/me");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export function useMe() {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: fetchMe, retry: false });
}

// Cancel any /api/me request still in flight first: its (older) answer would otherwise land
// after ours and overwrite it, e.g. a slow "logged out" response arriving right after login.
async function setMe(queryClient: QueryClient, me: MeResponse | null): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ME_QUERY_KEY });
  queryClient.setQueryData(ME_QUERY_KEY, me);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch<MeResponse>("/api/auth/login", { method: "POST", body: input }),
    onSuccess: (me) => setMe(queryClient, me),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiFetch<MeResponse>("/api/auth/register", { method: "POST", body: input }),
    onSuccess: (me) => setMe(queryClient, me),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>("/api/auth/logout", { method: "POST" }),
    onSuccess: async () => {
      await setMe(queryClient, null);
      // Drop every other cached query so the next user never sees the previous user's data.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_QUERY_KEY[0] });
    },
  });
}
