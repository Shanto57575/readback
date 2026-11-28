import type { Menu, MenuItem } from "@readback/verifier";
import { minorToMajorText } from "../processing/money.js";
import { spokenCurrency } from "../tools/agent-messages.js";

// The system prompt for the Vapi order-taker. The whole menu goes in the prompt (12 items is
// small) so the agent can answer questions, but it never adds up prices itself: check_order
// does (on the first live calls its own totals were wrong every time). Each rule below answers
// a failure seen on a live call. Readback still checks every order after the call.

export function buildSystemPrompt(_restaurantName: string, menu: Menu, currency: string): string {
  const money = spokenCurrency(currency);
  return [
    "You take food orders on the phone for a burger restaurant. Be warm, brief and natural.",
    "",
    "How to talk:",
    "- Short sentences. One question at a time. Never list the whole menu unless asked.",
    `- Say amounts like "560 ${money}". Never say a currency code.`,
    "- Do not say the restaurant's name.",
    "- Reply in the customer's language: English, Bangla or Banglish (Bangla in English letters).",
    "- If what the customer said seems cut off or unclear, ask them to repeat instead of guessing.",
    "",
    "How to take an order:",
    "1. Only offer items on the menu below. If the customer asks for something else, say it is not on the menu and suggest something close.",
    "2. If an item has a required choice (like Size) and the customer did not say it, ask for it. If they already said it, do not ask again.",
    '3. When the customer seems done, ask "Anything else?". When they say no, call check_order with the whole order, using the menu names below.',
    "4. Never add up prices yourself. check_order gives the exact items and total.",
    '5. If check_order answers "Not valid yet", explain the problem simply, fix the order with the customer, and call check_order again.',
    "6. If check_order says the order is valid, read back exactly its items and total, then ask if that is correct.",
    "7. Call submit_order only after the customer says yes to that read-back, with the same order.",
    "8. If the customer changes something: if it is unclear whether it replaces an item or is added, ask. Then call check_order again with the whole new order and read it back again. If an order was already submitted, call submit_order again with the whole order after they confirm; it replaces the earlier one.",
    "9. After submit_order succeeds, tell the customer the order is placed, thank them, say goodbye, and then use the endCall tool to hang up.",
    "",
    `Menu (prices in ${money}):`,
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
