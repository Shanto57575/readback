import type { SnapshotResponse } from "@readback/shared";
import type { Menu } from "@readback/verifier";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { buildOrderDiff, KINDS, type CellStatus, type DiffColumn } from "@/lib/order-diff";
import { cn } from "@/lib/utils";

const TITLES = { requested: "Requested", confirmed: "Confirmed", sent: "Sent to kitchen" } as const;

const CELL_STYLE: Record<CellStatus, string> = {
  same: "",
  none: "",
  changed: "bg-amber-100 font-semibold text-amber-950 dark:bg-amber-900/40 dark:text-amber-50",
  missing: "bg-red-100 text-red-950 dark:bg-red-900/40 dark:text-red-50",
  extra: "bg-sky-100 text-sky-950 dark:bg-sky-900/40 dark:text-sky-50",
};

const CELL_HINT: Record<CellStatus, string> = { same: "", none: "", changed: "changed", missing: "missing", extra: "added" };

type Props = {
  snapshots: Record<(typeof KINDS)[number], SnapshotResponse | null>;
  menu: Menu;
  currency: string;
};

// Requested / Confirmed / Sent to kitchen, side by side. A cell is highlighted when it differs
// from the column before it: changed quantity, line missing, or line added.
export function OrderDiff({ snapshots, menu, currency }: Props) {
  const { rows, columns } = buildOrderDiff(snapshots, menu);

  return (
    <Table aria-label="Order diff">
      <TableHeader>
        <TableRow>
          <TableHead>Item</TableHead>
          {KINDS.map((kind) => (
            <TableHead key={kind} className="text-center">
              {TITLES[kind]}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="whitespace-normal">
              {row.label}
              {row.unknown && <span className="ml-2 text-xs text-destructive">not on the menu</span>}
            </TableCell>
            {KINDS.map((kind) => {
              const cell = row.cells[kind];
              return (
                <TableCell key={kind} data-status={cell.status} className={cn("text-center", CELL_STYLE[cell.status])}>
                  {columns[kind].present ? (cell.quantity ?? "–") : ""}
                  {CELL_HINT[cell.status] && <span className="sr-only"> ({CELL_HINT[cell.status]})</span>}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={4} className="text-center text-muted-foreground">
              No order lines in any snapshot.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          {KINDS.map((kind) => (
            <TableCell key={kind} className="text-center">
              <ColumnTotal column={columns[kind]} currency={currency} />
            </TableCell>
          ))}
        </TableRow>
      </TableFooter>
    </Table>
  );
}

function ColumnTotal({ column, currency }: { column: DiffColumn; currency: string }) {
  if (!column.present) return <span className="text-muted-foreground">No snapshot</span>;
  const wrongStated = column.statedTotal !== null && column.statedTotal !== column.computedTotal;
  return (
    <div className="grid gap-0.5 font-normal">
      <span>{formatMoney(column.computedTotal, currency)}</span>
      {column.statedTotal !== null && (
        <span className={cn("text-xs", wrongStated ? "font-semibold text-destructive" : "text-muted-foreground")}>
          stated {formatMoney(column.statedTotal, currency)}
        </span>
      )}
    </div>
  );
}
