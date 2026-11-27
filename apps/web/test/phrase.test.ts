import { matchItem } from "@readback/verifier";
import { describe, expect, it } from "vitest";
import { splitQuantity } from "../src/lib/phrase";
import { toVerifierMenu } from "../src/lib/verifier-menu";
import { dhakaMenuResponse } from "./dhaka-menu";

describe("splitQuantity", () => {
  it.each([
    ["2 ta murgir burger", 2, "murgir burger"],
    ["২টা মুরগির বার্গার", 2, "মুরগির বার্গার"],
    ["3x Coke", 3, "coke"],
    ["ekta coke", 1, "coke"],
    ["duita beef burger", 2, "beef burger"],
    ["একটা কোক", 1, "কোক"],
    ["chicken burger", 1, "chicken burger"],
    ["ekta", 1, "ekta"],
  ])("%s -> %i × %s", (text, quantity, name) => {
    expect(splitQuantity(text)).toEqual({ quantity, name });
  });

  it("lets the demo phrase match exactly", () => {
    const menu = toVerifierMenu(dhakaMenuResponse());
    expect(matchItem(splitQuantity("2 ta murgir burger").name, menu)).toMatchObject({
      item: { name: "Chicken Burger" },
      confidence: 1,
    });
  });
});
