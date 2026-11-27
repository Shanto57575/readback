import { SEVERITY_BY_CODE } from "@readback/verifier";
import { describe, expect, it } from "vitest";
import { toQueryString } from "../src/api/query";
import { FINDING_LABELS, findingLabel } from "../src/lib/findings";
import {
  dateInputToIso,
  formatDuration,
  formatMoney,
  formatPercent,
  formatUsdMicros,
} from "../src/lib/format";

describe("formatters", () => {
  it("prints money from minor units", () => {
    expect(formatMoney(56000, "BDT")).toBe("560 BDT");
    expect(formatMoney(56050, "BDT")).toBe("560.50 BDT");
    expect(formatMoney(500, "JPY")).toBe("500 JPY");
  });

  it("prints Vapi cost, durations and percentages", () => {
    expect(formatUsdMicros(123_400)).toBe("$0.1234");
    expect(formatUsdMicros(null)).toBe("–");
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(null)).toBe("–");
    expect(formatPercent(0.5)).toBe("50%");
    expect(formatPercent(1 / 3)).toBe("33.3%");
    expect(formatPercent(null)).toBe("–");
  });

  it("turns a date input into the start or end of that local day", () => {
    const start = new Date(dateInputToIso("2026-11-20", "start")!);
    const end = new Date(dateInputToIso("2026-11-20", "end")!);
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([20, 0, 0]);
    expect([end.getDate(), end.getHours(), end.getMinutes()]).toEqual([20, 23, 59]);
    expect(dateInputToIso("", "start")).toBeUndefined();
  });
});

describe("finding labels", () => {
  it("has plain words for every code the verifier can emit", () => {
    expect(Object.keys(FINDING_LABELS).sort()).toEqual(Object.keys(SEVERITY_BY_CODE).sort());
    expect(findingLabel("SENT_DIFFERS_FROM_CONFIRMED")).toBe("Kitchen got a different order");
    expect(findingLabel("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });
});

describe("toQueryString", () => {
  it("skips empty values and keeps order", () => {
    expect(toQueryString({ status: "open", code: undefined, cursor: "", limit: 20, hasFindings: true })).toBe(
      "?status=open&limit=20&hasFindings=true",
    );
    expect(toQueryString({})).toBe("");
  });
});

describe("findingMessage", () => {
  it("writes price mismatches in money, and keeps other messages", async () => {
    const { findingMessage } = await import("../src/lib/findings");
    const { finding } = await import("./fixtures");
    const price = finding({ code: "PRICE_MISMATCH", message: "Stated total 45000 does not match computed total 50000", evidence: { statedTotal: 45000, computedTotal: 50000 } });
    expect(findingMessage(price, "BDT")).toBe("The agent said 450 BDT, but the order adds up to 500 BDT");
    expect(findingMessage(finding(), "BDT")).toBe("Beef Burger: confirmed 3, sent 2");
  });
});
