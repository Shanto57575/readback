import { z } from "zod";

// ?cursor=&limit= on every list route. The cursor is the id of the last item of the previous
// page; ids are UUIDv7, so newest first means id descending.
export const pageQuerySchema = z.object({
  cursor: z.string().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Page<T> = { items: T[]; nextCursor: string | null };
