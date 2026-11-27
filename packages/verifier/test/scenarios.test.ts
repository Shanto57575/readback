import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ExtractedOrder, FindingCode } from "../src/types.js";
import { verifyCall } from "../src/verifyCall.js";
import { loadDhakaMenu } from "./fixtures/dhaka-menu.js";

// Every file in test/scenarios is one phone call. The finding codes must match exactly:
// a missing finding and an extra (false) finding both fail.

type Scenario = {
  name: string;
  menu: "dhaka-burger-house";
  requested?: ExtractedOrder;
  confirmed?: ExtractedOrder;
  sent?: ExtractedOrder;
  ticketCreated: boolean;
  expectedFindingCodes: FindingCode[];
};

const scenarioDir = new URL("./scenarios/", import.meta.url);
const scenarios = readdirSync(scenarioDir)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => ({
    file,
    scenario: JSON.parse(readFileSync(new URL(file, scenarioDir), "utf8")) as Scenario,
  }));

const menu = loadDhakaMenu();

describe("scenario suite", () => {
  it("has at least 15 scenarios", () => {
    expect(scenarios.length).toBeGreaterThanOrEqual(15);
  });

  it.each(scenarios)("$file", ({ scenario }) => {
    expect(scenario.menu).toBe("dhaka-burger-house");
    const { requested, confirmed, sent, ticketCreated } = scenario;
    const findings = verifyCall({ requested, confirmed, sent, menu, ticketCreated });
    const codes = findings.map((finding) => finding.code).sort();
    expect(codes, scenario.name).toEqual([...scenario.expectedFindingCodes].sort());
  });
});
