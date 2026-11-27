import type { SnapshotResponse } from "@readback/shared";
import { lineKey, normalizeText, resolveOrder, type ExtractedLine, type Menu } from "@readback/verifier";

// The three-way order diff, computed in the browser with the same verifier the server uses.
// Rows are aligned by the verifier's line key (menu item + sorted modifiers), so "চিকেন বার্গার"
// in the request and "Chicken Burger" on the ticket end up on the same row.

export const KINDS = ["requested", "confirmed", "sent"] as const;
export type Kind = (typeof KINDS)[number];

// How a cell compares with the column before it (requested -> confirmed -> sent).
export type CellStatus = "same" | "changed" | "missing" | "extra" | "none";

export type DiffRow = {
  key: string;
  label: string; // "Chicken Burger + Extra Cheese", or the raw name of an unknown item
  unknown: boolean;
  cells: Record<Kind, { quantity: number | null; status: CellStatus }>;
};

export type DiffColumn = { present: boolean; computedTotal: number; statedTotal: number | null };

export type OrderDiffResult = { rows: DiffRow[]; columns: Record<Kind, DiffColumn> };

type Snapshots = Record<Kind, SnapshotResponse | null>;
type RowData = { label: string; unknown: boolean; quantities: Partial<Record<Kind, number>> };

export function buildOrderDiff(snapshots: Snapshots, menu: Menu): OrderDiffResult {
  const rows = new Map<string, RowData>();
  const columns = {} as Record<Kind, DiffColumn>;

  for (const kind of KINDS) {
    const snapshot = snapshots[kind];
    if (!snapshot) {
      columns[kind] = { present: false, computedTotal: 0, statedTotal: null };
      continue;
    }
    const { lines, findings } = resolveOrder({ lines: snapshot.items as ExtractedLine[] }, menu);
    columns[kind] = {
      present: true,
      computedTotal: lines.reduce((sum, line) => sum + line.lineTotal, 0),
      statedTotal: snapshot.statedTotal,
    };
    for (const line of lines) {
      addQuantity(rows, lineKey(line), kind, line.quantity, labelOf(line.name, line.modifierIds, menu), false);
    }
    // Items not on the menu are left out of `lines`, but they belong in the diff too.
    for (const finding of findings.filter((f) => f.code === "UNKNOWN_ITEM")) {
      const name = String(finding.evidence.name);
      const quantity = snapshot.items.find((item) => item.name === name)?.quantity ?? 1;
      addQuantity(rows, `unknown:${normalizeText(name)}`, kind, quantity, name, true);
    }
  }

  return {
    rows: [...rows.entries()].map(([key, row]) => ({
      key,
      label: row.label,
      unknown: row.unknown,
      cells: cellsOf(row.quantities, columns),
    })),
    columns,
  };
}

function addQuantity(rows: Map<string, RowData>, key: string, kind: Kind, quantity: number, label: string, unknown: boolean) {
  const row = rows.get(key) ?? { label, unknown, quantities: {} };
  row.quantities[kind] = (row.quantities[kind] ?? 0) + quantity;
  rows.set(key, row);
}

function cellsOf(quantities: RowData["quantities"], columns: Record<Kind, DiffColumn>): DiffRow["cells"] {
  const cells = {} as DiffRow["cells"];
  KINDS.forEach((kind, index) => {
    const quantity = quantities[kind] ?? null;
    const previous = KINDS[index - 1];
    const comparable = previous !== undefined && columns[previous].present && columns[kind].present;
    cells[kind] = { quantity, status: comparable ? compare(quantities[previous] ?? null, quantity) : "none" };
  });
  return cells;
}

function compare(before: number | null, after: number | null): CellStatus {
  if (before === after) return "same";
  if (after === null) return "missing";
  if (before === null) return "extra";
  return "changed";
}

function labelOf(name: string, modifierIds: string[], menu: Menu): string {
  const modifierNames = new Map(
    menu.items.flatMap((item) => item.modifierGroups.flatMap((group) => group.modifiers.map((m) => [m.id, m.name] as const))),
  );
  const modifiers = modifierIds.map((id) => modifierNames.get(id) ?? id);
  return modifiers.length > 0 ? `${name} + ${modifiers.join(", ")}` : name;
}
