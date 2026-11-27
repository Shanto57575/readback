import { describe, expect, it } from "vitest";
import type { ExtractedOrder, Menu } from "../src/types.js";
import { verifyCall } from "../src/verifyCall.js";
import { beefBurger, smallMenu } from "./fixtures/small-menu.js";

const order = (...lines: [string, number][]): ExtractedOrder => ({
  lines: lines.map(([name, quantity]) => ({ name, quantity, modifiers: [] })),
});
const codesOf = (findings: { code: string }[]) => findings.map((finding) => finding.code);

describe("verifyCall", () => {
  it("finds nothing for a clean call", () => {
    const burgers = order(["beef burger", 2]);
    expect(
      verifyCall({ requested: burgers, confirmed: burgers, sent: burgers, menu: smallMenu, ticketCreated: true }),
    ).toEqual([]);
  });

  it("compares requested with confirmed", () => {
    const findings = verifyCall({
      requested: order(["beef burger", 1]),
      confirmed: order(["chicken burger", 1]),
      menu: smallMenu,
      ticketCreated: false,
    });
    expect(codesOf(findings)).toEqual([
      "CONFIRMED_DIFFERS_FROM_REQUESTED",
      "CONFIRMED_DIFFERS_FROM_REQUESTED",
      "TICKET_MISSING",
    ]);
  });

  it("compares confirmed with sent", () => {
    const findings = verifyCall({
      requested: order(["beef burger", 3]),
      confirmed: order(["beef burger", 3]),
      sent: order(["beef burger", 2]),
      menu: smallMenu,
      ticketCreated: true,
    });
    expect(findings).toEqual([
      expect.objectContaining({
        code: "SENT_DIFFERS_FROM_CONFIRMED",
        evidence: expect.objectContaining({ confirmed: 3, sent: 2 }),
      }),
    ]);
  });

  it("flags a ticket without a read-back", () => {
    const findings = verifyCall({ sent: order(["beef burger", 1]), menu: smallMenu, ticketCreated: true });
    expect(codesOf(findings)).toEqual(["NO_READBACK"]);
  });

  it("flags a confirmed order without a ticket", () => {
    const findings = verifyCall({ confirmed: order(["beef burger", 1]), menu: smallMenu, ticketCreated: false });
    expect(codesOf(findings)).toEqual(["TICKET_MISSING"]);
  });

  it("finds nothing when nothing was ordered", () => {
    expect(verifyCall({ menu: smallMenu, ticketCreated: false })).toEqual([]);
  });

  it("merges the same problem from several snapshots into one finding", () => {
    const menu: Menu = { items: [{ ...beefBurger, available: false }] };
    const burger = order(["beef burger", 1]);
    const findings = verifyCall({ requested: burger, confirmed: burger, sent: burger, menu, ticketCreated: true });
    expect(findings).toEqual([
      expect.objectContaining({
        code: "UNAVAILABLE_ITEM",
        evidence: expect.objectContaining({ snapshots: ["confirmed", "sent"] }),
      }),
    ]);
  });

  it("ignores menu problems the customer asked for but the agent did not confirm", () => {
    const findings = verifyCall({
      requested: order(["pizza", 1], ["beef burger", 1]),
      confirmed: order(["beef burger", 1]),
      sent: order(["beef burger", 1]),
      menu: smallMenu,
      ticketCreated: true,
    });
    expect(findings).toEqual([]);
  });

  it("keeps low match confidence from the requested snapshot", () => {
    const findings = verifyCall({
      requested: order(["chikn brgr", 1]),
      confirmed: order(["chicken burger", 1]),
      sent: order(["chicken burger", 1]),
      menu: smallMenu,
      ticketCreated: true,
    });
    expect(findings).toEqual([
      expect.objectContaining({
        code: "LOW_MATCH_CONFIDENCE",
        evidence: expect.objectContaining({ snapshots: ["requested"] }),
      }),
    ]);
  });

  it("sorts findings by severity", () => {
    const findings = verifyCall({
      confirmed: { lines: [{ name: "coke", quantity: 1, modifiers: [] }], statedTotal: 1 },
      menu: smallMenu,
      ticketCreated: false,
    });
    expect(codesOf(findings)).toEqual(["PRICE_MISMATCH", "TICKET_MISSING", "MISSING_REQUIRED_MODIFIER"]);
  });
});
