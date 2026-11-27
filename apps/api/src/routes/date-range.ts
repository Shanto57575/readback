// { from?, to? } ISO strings -> a Prisma filter on a DateTime column (both ends included).
export function createdAtRange(range: { from?: string; to?: string }) {
  if (!range.from && !range.to) return {};
  return {
    createdAt: {
      ...(range.from ? { gte: new Date(range.from) } : {}),
      ...(range.to ? { lte: new Date(range.to) } : {}),
    },
  };
}
