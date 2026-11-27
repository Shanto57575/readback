import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toolCallsSchema } from "../../src/vapi/payload.schema.js";
import { vapiAdapter } from "../../src/vapi/adapter.js";
import { loadFixture } from "../helpers/vapi.js";

const names = readdirSync(new URL("../fixtures/vapi/", import.meta.url))
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));

describe("Vapi fixtures", () => {
  it("cover every case phase 2 asks for", () => {
    expect(names).toEqual(
      expect.arrayContaining([
        "status-in-progress",
        "status-ended",
        "eocr-clean",
        "eocr-confirmed-differs",
        "eocr-clean-duplicate",
        "tool-calls-valid",
        "tool-calls-invalid",
      ]),
    );
  });

  it.each(names)("%s is marked hand-written and has a dedup key", (name) => {
    const fixture = loadFixture(name);
    expect(fixture._fixture).toBe("hand-written, replace with captured payload in phase 4");
    expect(vapiAdapter.dedupKey(fixture)).not.toBeNull();
  });

  it("tool-call fixtures match the tool-calls schema", () => {
    for (const name of ["tool-calls-valid", "tool-calls-invalid"]) {
      expect(toolCallsSchema.safeParse(loadFixture(name)).success, name).toBe(true);
    }
  });
});
