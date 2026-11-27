import { HttpError } from "../errors.js";
import { Prisma } from "../generated/prisma/client.js";

export type Duplicate = { code: string; message: string };

export const duplicateItem: Duplicate = {
  code: "DUPLICATE_ITEM",
  message: "An item with this name already exists",
};

export const duplicateAlias: Duplicate = {
  code: "DUPLICATE_ALIAS",
  message: "This alias is already used on the menu",
};

export const notFound = (what: string) => new HttpError(404, "NOT_FOUND", `${what} not found`);

// Turns the two database errors a client can cause into HTTP errors:
// P2025 = no row matched the (tenant-scoped) where clause, P2002 = unique constraint broken.
export async function translateDbError<T>(
  query: PromiseLike<T>,
  what: string,
  duplicate?: Duplicate,
): Promise<T> {
  try {
    return await query;
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError)) throw err;
    if (err.code === "P2025") throw notFound(what);
    if (err.code === "P2002" && duplicate) {
      throw new HttpError(409, duplicate.code, duplicate.message);
    }
    throw err;
  }
}
