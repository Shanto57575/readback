import type { Finding, Menu } from "@readback/verifier";
import { describe, expect, it } from "vitest";
import { correctionMessage, formatMoney, shortTicketId, submittedMessage } from "../../src/tools/agent-messages.js";

const menu: Menu = {
  items: [
    {
      id: "coke", name: "Coke", category: "Drinks", basePrice: 4000, available: true, aliases: [],
      modifierGroups: [{
        id: "size", name: "Size", required: true, minSelect: 1, maxSelect: 1,
        modifiers: [
          { id: "r", name: "Regular", priceDelta: 0, available: true, aliases: [] },
          { id: "l", name: "Large", priceDelta: 2000, available: true, aliases: [] },
          { id: "x", name: "Huge", priceDelta: 9000, available: false, aliases: [] },
        ],
      }],
    },
  ],
};
const finding = (code: Finding["code"], evidence: Record<string, unknown>): Finding => ({
  code, severity: "high", message: `raw ${code}`, evidence,
});

describe("formatMoney", () => {
  it("prints minor units as major units", () => {
    expect(formatMoney(56000, "BDT")).toBe("560 BDT");
    expect(formatMoney(56050, "BDT")).toBe("560.50 BDT");
    expect(formatMoney(5, "USD")).toBe("0.05 USD");
  });
});

describe("correctionMessage", () => {
  it("explains unknown items and missing required choices with the available options", () => {
    const message = correctionMessage(
      [finding("UNKNOWN_ITEM", { name: "pizza" }), finding("MISSING_REQUIRED_MODIFIER", { item: "Coke", group: "Size" })],
      menu,
      "BDT",
    );
    expect(message).toBe(
      "Not submitted. 'pizza' is not on the menu. Coke needs a size: Regular or Large. Please fix the order with the customer and try again.",
    );
  });

  it("covers every blocking code in one line", () => {
    const message = correctionMessage(
      [
        finding("UNAVAILABLE_ITEM", { item: "Veggie Burger" }),
        finding("INVALID_MODIFIER", { item: "Coke", modifier: "extra cheese", reason: "not_on_item" }),
        finding("INVALID_MODIFIER", { item: "Coke", modifier: "Huge", reason: "unavailable" }),
        finding("INVALID_MODIFIER", { item: "Coke", group: "Size", reason: "too_many_in_group", maxSelect: 1 }),
        finding("QTY_OUT_OF_RANGE", { item: "Coke", quantity: 50, max: 20 }),
        finding("PRICE_MISMATCH", { statedTotal: 50000, computedTotal: 56000 }),
        finding("NO_READBACK", {}),
      ],
      menu,
      "BDT",
    );
    expect(message).toContain("Veggie Burger is not available right now.");
    expect(message).toContain("'extra cheese' is not an option for Coke.");
    expect(message).toContain("'Huge' is not available for Coke.");
    expect(message).toContain("Coke allows only 1 size choice(s).");
    expect(message).toContain("A quantity of 50 for Coke is not allowed (1 to 20).");
    expect(message).toContain("The total is 560 taka, not 500 taka.");
    expect(message).toContain("raw NO_READBACK");
    expect(message).not.toMatch(/\n/);
  });

  it("does not repeat the same sentence and stays short", () => {
    const same = finding("UNKNOWN_ITEM", { name: "pizza" });
    expect(correctionMessage([same, same], menu, "BDT").match(/pizza/g)).toHaveLength(1);
    const many = Array.from({ length: 50 }, (_, i) => finding("UNKNOWN_ITEM", { name: `item ${i}` }));
    expect(correctionMessage(many, menu, "BDT").length).toBeLessThanOrEqual(500);
  });
});

describe("submittedMessage", () => {
  it("gives the total and a short ticket number", () => {
    const id = "019a1b2c-3d4e-7f00-8abc-def012345678";
    expect(shortTicketId(id)).toBe("345678");
    expect(submittedMessage(56000, "BDT", id)).toBe("Order submitted. Total 560 taka. Ticket #345678.");
  });
});
