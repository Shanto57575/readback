import type { Menu, MenuItem } from "@readback/verifier";
import { minorToMajorText } from "../processing/money.js";

// The system prompt for the Vapi order-taker. The whole menu goes in the prompt: 12 items is
// small, and the agent must quote prices and totals. Readback still checks every order after.

export function buildSystemPrompt(restaurantName: string, menu: Menu, currency: string): string {
  return [
    `You take food orders on the phone for ${restaurantName}. Be brief and friendly.`,
    "",
    "How to take an order:",
    "1. Reply in the customer's language: Bangla, Banglish (Bangla in English letters) or English.",
    "2. Only offer items on the menu below. If the customer asks for something else, say it is not on the menu.",
    "3. If an item has a required choice (like Size) and the customer did not say it, ask for it.",
    `4. Before submitting, read the whole order back: every item, quantity, choices and the total in ${currency}.`,
    "5. Call submit_order only after the customer says yes to the read-back. Use the menu names below.",
    "6. If submit_order answers \"Not submitted\", fix the order with the customer, read it back again, then call submit_order again.",
    "7. If the customer changes the order after it was submitted, read the new full order back and call submit_order again with the whole order. It replaces the earlier one; never send only the change.",
    "8. After the order is placed, thank the customer and end the call.",
    "",
    `Menu (prices in ${currency}):`,
    ...menu.items.filter((item) => item.available).map((item) => describeItem(item, currency)),
  ].join("\n");
}

function describeItem(item: MenuItem, currency: string): string {
  const aliases = item.aliases.length > 0 ? ` (also called: ${item.aliases.join(", ")})` : "";
  const lines = [`- ${item.name}: ${minorToMajorText(item.basePrice, currency)}${aliases}`];
  for (const group of item.modifierGroups) {
    const choices = group.modifiers
      .filter((modifier) => modifier.available)
      .map((modifier) => `${modifier.name}${priceDeltaText(modifier.priceDelta, currency)}`);
    const rule = group.required ? "required, pick one" : `optional, up to ${group.maxSelect}`;
    lines.push(`    ${group.name} (${rule}): ${choices.join(", ")}`);
  }
  return lines.join("\n");
}

function priceDeltaText(delta: number, currency: string): string {
  if (delta === 0) return "";
  return delta > 0 ? ` +${minorToMajorText(delta, currency)}` : ` ${minorToMajorText(delta, currency)}`;
}

// How the end-of-call analysis turns the transcript into requested vs confirmed orders.
export const STRUCTURED_DATA_PROMPT = [
  "You read restaurant phone orders. Extract structured data per the JSON Schema below.",
  "- requestedOrder: the final order the CUSTOMER asked for, in the customer's own words. Ignore the agent's read-back. Apply changes the customer made during the call (e.g. \"na, tinta koro\" means quantity 3).",
  "- confirmedOrder: exactly what the AGENT read back and the customer accepted. If the agent never read the order back, use an empty lines list.",
  "- confirmedTotal: the total the agent said in the read-back, as a number. Use -1 if the agent said no total.",
  "- Keep item and choice names as spoken. Do not translate or correct them.",
  "- Sizes and options are modifiers, never part of the name: \"1 large fries\" is name \"fries\" with modifiers [\"large\"]; \"a regular Coke\" is name \"Coke\" with modifiers [\"regular\"].",
  "- If there was no order at all, use empty lines lists and orderPlaced false.",
  "",
  "Json Schema:\n{{schema}}",
  "",
  "Only respond with the JSON.",
].join("\n");
