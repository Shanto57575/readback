import type { SnapshotResponse } from "@readback/shared";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrderDiff } from "../src/components/calls/OrderDiff";
import { buildOrderDiff } from "../src/lib/order-diff";
import { toVerifierMenu } from "../src/lib/verifier-menu";
import { dhakaMenuResponse } from "./dhaka-menu";

afterEach(cleanup);

const menu = toVerifierMenu(dhakaMenuResponse());
const snap = (lines: [string, number, string[]?][], statedTotal: number | null = null, source: SnapshotResponse["source"] = "analysis"): SnapshotResponse => ({
  items: lines.map(([name, quantity, modifiers = []]) => ({ name, quantity, modifiers })),
  statedTotal,
  source,
});

describe("buildOrderDiff", () => {
  it("aligns Bangla, Banglish and English names of the same item on one row", () => {
    const { rows } = buildOrderDiff(
      {
        requested: snap([["চিকেন বার্গার", 2, ["extra cheese"]]]),
        confirmed: snap([["murgir burger", 2, ["Extra Cheese"]]]),
        sent: snap([["Chicken Burger", 2, ["Extra Cheese"]]], null, "tool_call"),
      },
      menu,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      label: "Chicken Burger + Extra Cheese",
      cells: { requested: { quantity: 2, status: "none" }, confirmed: { quantity: 2, status: "same" }, sent: { quantity: 2, status: "same" } },
    });
  });

  it("marks changed, missing and added lines against the previous column", () => {
    const { rows } = buildOrderDiff(
      {
        requested: snap([["beef burger", 3], ["coke", 1, ["regular"]]]),
        confirmed: snap([["beef burger", 3], ["coke", 1, ["regular"]]]),
        sent: snap([["Beef Burger", 2], ["French Fries", 1, ["Large"]]]),
      },
      menu,
    );
    const byLabel = Object.fromEntries(rows.map((row) => [row.label, row.cells.sent]));
    expect(byLabel["Beef Burger"]).toEqual({ quantity: 2, status: "changed" });
    expect(byLabel["Coke + Regular"]).toEqual({ quantity: null, status: "missing" });
    expect(byLabel["French Fries + Large"]).toEqual({ quantity: 1, status: "extra" });
  });

  it("keeps the same item with different options on separate rows", () => {
    const { rows } = buildOrderDiff(
      { requested: snap([["chicken burger", 1, ["extra cheese"]], ["chicken burger", 1]]), confirmed: null, sent: null },
      menu,
    );
    expect(rows.map((row) => row.label)).toEqual(["Chicken Burger + Extra Cheese", "Chicken Burger"]);
  });

  it("shows unknown items as their own row", () => {
    const { rows } = buildOrderDiff({ requested: snap([["pizza", 2], ["beef burger", 1]]), confirmed: snap([["beef burger", 1]]), sent: null }, menu);
    const pizza = rows.find((row) => row.unknown);
    expect(pizza).toMatchObject({ label: "pizza", cells: { requested: { quantity: 2 }, confirmed: { quantity: null, status: "missing" } } });
  });

  it("computes each column's total and keeps the stated total", () => {
    const { columns } = buildOrderDiff({ requested: null, confirmed: snap([["beef burger", 2]], 50000), sent: snap([["Beef Burger", 2]]) }, menu);
    expect(columns.requested).toEqual({ present: false, computedTotal: 0, statedTotal: null });
    expect(columns.confirmed).toEqual({ present: true, computedTotal: 56000, statedTotal: 50000 });
    expect(columns.sent.computedTotal).toBe(56000);
  });

  it("does not compare with a missing snapshot", () => {
    const { rows } = buildOrderDiff({ requested: null, confirmed: null, sent: snap([["Beef Burger", 1]]) }, menu);
    expect(rows[0]?.cells.sent.status).toBe("none");
  });
});

describe("<OrderDiff>", () => {
  it("highlights the changed cell and flags a wrong stated total", () => {
    render(
      <OrderDiff
        snapshots={{ requested: snap([["beef burger", 3]]), confirmed: snap([["beef burger", 3]], 70000), sent: snap([["Beef Burger", 2]]) }}
        menu={menu}
        currency="BDT"
      />,
    );
    const table = screen.getByRole("table", { name: "Order diff" });
    const row = within(table).getByText("Beef Burger").closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    expect(cells.map((cell) => cell.getAttribute("data-status"))).toEqual([null, "none", "same", "changed"]);
    expect(cells[3]!.textContent).toBe("2 (changed)");
    expect(within(table).getByText("stated 700 BDT").className).toContain("text-destructive");
    expect(within(table).getAllByText("840 BDT")).toHaveLength(2);
    expect(within(table).getByText("560 BDT")).toBeTruthy();
  });

  it("says when a snapshot is missing", () => {
    render(<OrderDiff snapshots={{ requested: null, confirmed: null, sent: null }} menu={menu} currency="BDT" />);
    expect(screen.getAllByText("No snapshot")).toHaveLength(3);
    expect(screen.getByText("No order lines in any snapshot.")).toBeTruthy();
  });
});
