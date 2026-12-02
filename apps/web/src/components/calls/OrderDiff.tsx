import type { SnapshotResponse } from "@readback/shared";
import type { Menu } from "@readback/verifier";
import { ChefHat, Headset, User, type LucideIcon } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { buildOrderDiff, KINDS, type CellStatus, type DiffColumn, type Kind } from "@/lib/order-diff";
import { cn } from "@/lib/utils";

const COLUMNS: Record<Kind, { title: string; who: string; icon: LucideIcon }> = {
  requested: { title: "Requested", who: "What the customer asked for", icon: User },
  confirmed: { title: "Confirmed", who: "What the agent read back", icon: Headset },
  sent: { title: "Sent to kitchen", who: "What the ticket said", icon: ChefHat },
};

// The quantity itself carries the mark: a highlighter stroke when it changed, struck out in red
// when the line was dropped, teal when it was added.
const MARK: Record<CellStatus, string> = {
  same: "",
  none: "",
  changed: "marker px-1 font-bold",
  missing: "font-semibold text-high",
  extra: "rounded bg-accent px-1.5 font-semibold text-accent-foreground",
};

const CELL_HINT: Record<CellStatus, string> = { same: "", none: "", changed: "changed", missing: "missing", extra: "added" };

const COL = "border-l border-dashed px-4 text-center";

type Props = {
  snapshots: Record<Kind, SnapshotResponse | null>;
  menu: Menu;
  currency: string;
};

// Requested / Confirmed / Sent to kitchen, side by side like three order slips. A quantity is
// marked when it differs from the column before it: changed, missing, or added.
export function OrderDiff({ snapshots, menu, currency }: Props) {
  const { rows, columns } = buildOrderDiff(snapshots, menu);

  return (
    <div className="grid gap-3">
      <div className="relative overflow-x-auto rounded-lg border bg-[#fcfdfc]">
        <table aria-label="Order diff" className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">Item</th>
              {KINDS.map((kind) => (
                <ColumnHead key={kind} kind={kind} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-dashed last:border-b-0">
                <td className="px-4 py-3 font-medium">
                  {row.label}
                  {row.unknown && <span className="ml-2 rounded bg-high-soft px-1.5 py-0.5 text-xs font-semibold text-high">not on the menu</span>}
                </td>
                {KINDS.map((kind) => {
                  const cell = row.cells[kind];
                  return (
                    <td key={kind} data-status={cell.status} className={cn(COL, "py-3 text-base tabular")}>
                      <span className={MARK[cell.status]}>{columns[kind].present ? (cell.quantity ?? "–") : ""}</span>
                      {CELL_HINT[cell.status] && <span className="sr-only"> ({CELL_HINT[cell.status]})</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                  No order lines in any snapshot.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-double bg-muted/40">
              <td className="px-4 py-3 font-semibold">Total</td>
              {KINDS.map((kind) => (
                <td key={kind} className={cn(COL, "py-3")}>
                  <ColumnTotal column={columns[kind]} currency={currency} />
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <Legend />
    </div>
  );
}

function ColumnHead({ kind }: { kind: Kind }) {
  const { title, who, icon: Icon } = COLUMNS[kind];
  return (
    <th className={cn(COL, "py-3 align-top font-normal")}>
      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {title}
      </span>
      <span className="mt-0.5 block text-xs text-muted-foreground">{who}</span>
    </th>
  );
}

function ColumnTotal({ column, currency }: { column: DiffColumn; currency: string }) {
  if (!column.present) return <span className="text-muted-foreground">No snapshot</span>;
  const wrongStated = column.statedTotal !== null && column.statedTotal !== column.computedTotal;
  return (
    <div className="grid gap-0.5">
      <span className="font-semibold tabular">{formatMoney(column.computedTotal, currency)}</span>
      {column.statedTotal !== null && (
        <span className={cn("text-xs tabular", wrongStated ? "font-semibold text-high" : "text-muted-foreground")}>
          said {formatMoney(column.statedTotal, currency)}
        </span>
      )}
    </div>
  );
}

function Legend() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
      <span>
        <span className="marker px-1 font-bold text-foreground">2</span> changed from the column before
      </span>
      <span>
        <span className="font-semibold text-high">–</span> dropped
      </span>
      <span>
        <span className="rounded bg-accent px-1.5 font-semibold text-accent-foreground">1</span> added
      </span>
    </p>
  );
}
