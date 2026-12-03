import { ChevronLeft, ChevronRight } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { PAGE_SIZES, pageList, rangeText } from "@/lib/paging";
import { cn } from "@/lib/utils";

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  compact?: boolean; // previous/next only, for narrow places such as a kitchen column
};

const PAGE_BUTTON =
  "grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm font-medium tabular transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40";

// "Showing 21–40 of 183", the page buttons, and a rows-per-page picker.
export function Pagination({ page, pageCount, total, limit, onPageChange, onLimitChange, compact = false }: PaginationProps) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <p className="tabular">
        {compact ? "" : "Showing "}
        <span className="font-semibold text-foreground">{rangeText(page, limit, total)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {onLimitChange && !compact && (
          <label className="flex items-center gap-2">
            Rows per page
            <NativeSelect aria-label="Rows per page" className="h-8" value={limit} onChange={(e) => onLimitChange(Number(e.target.value))}>
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <button type="button" className={cn(PAGE_BUTTON, "hover:bg-white/[0.06]")} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          {!compact &&
            pageList(page, pageCount).map((item, index) =>
              item === "gap" ? (
                <span key={`gap-${index}`} className="px-1" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? "page" : undefined}
                  onClick={() => onPageChange(item)}
                  className={cn(PAGE_BUTTON, item === page ? "bg-brand text-primary-foreground" : "hover:bg-white/[0.06] hover:text-foreground")}
                >
                  {item}
                </button>
              ),
            )}
          <button type="button" className={cn(PAGE_BUTTON, "hover:bg-white/[0.06]")} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} aria-label="Next page">
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
