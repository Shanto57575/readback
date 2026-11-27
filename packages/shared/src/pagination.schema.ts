import { z } from "zod";

// ?cursor=&limit= on every list route. The cursor is the id of the last item of the previous
// page; ids are UUIDv7, so newest first means id descending.
export const pageQuerySchema = z.object({
  cursor: z.string().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Page<T> = { items: T[]; nextCursor: string | null };

// ?from=&to= on lists and stats: ISO datetimes, sent by the browser in its own time zone.
export const dateRangeSchema = z
  .object({
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((range) => !range.from || !range.to || range.from <= range.to, {
    message: "must not be after `to`",
    path: ["from"],
  });
