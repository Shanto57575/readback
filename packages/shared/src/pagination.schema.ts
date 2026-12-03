import { z } from "zod";

// Every list route pages in one of two ways:
// - ?cursor=&limit=: the cursor is the id of the last item of the previous page; ids are UUIDv7,
//   so newest first means id descending. Good for "load more".
// - ?page=&limit=: numbered pages, and the answer also carries the total. Good for a table.
// With `page`, `cursor` is ignored.
export const pageQuerySchema = z.object({
  cursor: z.string().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Page<T> = { items: T[]; nextCursor: string | null };

// The answer to a ?page= request.
export type NumberedPage<T> = Page<T> & { total: number; page: number; pageCount: number };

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
