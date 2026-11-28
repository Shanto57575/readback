import type { Finding, Menu } from "@readback/verifier";

// Short sentences the voice agent can say or act on. Vapi requires one flat, single-line string.

const MAX_RESULT_LENGTH = 500;

// 56000 BDT minor units -> "560 BDT"; 56050 -> "560.50 BDT".
export function formatMoney(minor: number, currency: string): string {
  const major = minor / 100;
  const text = Number.isInteger(major) ? String(major) : major.toFixed(2);
  return `${text} ${currency}`;
}

// How the agent should say an amount: "560 taka" (a voice reading "BDT" says "b d t").
const SPOKEN_CURRENCY: Record<string, string> = { BDT: "taka" };

export function spokenMoney(minor: number, currency: string): string {
  return formatMoney(minor, currency).replace(currency, SPOKEN_CURRENCY[currency] ?? currency);
}

export function spokenCurrency(currency: string): string {
  return SPOKEN_CURRENCY[currency] ?? currency;
}

// "Not submitted." from submit_order, "Not valid yet." from check_order.
export function correctionMessage(findings: Finding[], menu: Menu, currency: string, opening = "Not submitted."): string {
  const sentences = findings.map((finding) => sentenceFor(finding, menu, currency));
  const unique = [...new Set(sentences)];
  return oneLine(`${opening} ${unique.join(" ")} Please fix the order with the customer and try again.`);
}

export function submittedMessage(total: number, currency: string, ticketId: string, replaced = false): string {
  const what = replaced ? "Order updated" : "Order submitted";
  return `${what}. Total ${spokenMoney(total, currency)}. Ticket #${shortTicketId(ticketId)}.`;
}

type QuotedLine = { name: string; quantity: number; modifierNames: string[] };

// check_order's answer: the order in menu names and the exact total, for the read-back.
export function quoteMessage(lines: QuotedLine[], total: number, currency: string): string {
  const items = lines.map((line) => {
    const options = line.modifierNames.length > 0 ? ` (${line.modifierNames.join(", ")})` : "";
    return `${line.quantity} ${line.name}${options}`;
  });
  return oneLine(`Valid. Order: ${items.join("; ")}. Total ${spokenMoney(total, currency)}. Read back exactly these items and this total.`);
}

// The last 6 characters of the id are random in a UUIDv7, and easy to read out.
export function shortTicketId(ticketId: string): string {
  return ticketId.replace(/-/g, "").slice(-6).toUpperCase();
}

function sentenceFor(finding: Finding, menu: Menu, currency: string): string {
  const e = finding.evidence as Record<string, unknown>;
  switch (finding.code) {
    case "UNKNOWN_ITEM":
      return `'${String(e.name)}' is not on the menu.`;
    case "UNAVAILABLE_ITEM":
      return `${String(e.item)} is not available right now.`;
    case "INVALID_MODIFIER":
      return invalidModifierSentence(e);
    case "MISSING_REQUIRED_MODIFIER":
      return `${String(e.item)} needs a ${String(e.group).toLowerCase()}: ${optionsOf(menu, e).join(" or ")}.`;
    case "QTY_OUT_OF_RANGE":
      return `A quantity of ${String(e.quantity)} for ${String(e.item)} is not allowed (1 to ${String(e.max)}).`;
    case "PRICE_MISMATCH":
      return `The total is ${spokenMoney(Number(e.computedTotal), currency)}, not ${spokenMoney(Number(e.statedTotal), currency)}.`;
    default:
      return finding.message;
  }
}

function invalidModifierSentence(e: Record<string, unknown>): string {
  if (e.reason === "unavailable") return `'${String(e.modifier)}' is not available for ${String(e.item)}.`;
  if (e.reason === "too_many_in_group") {
    return `${String(e.item)} allows only ${String(e.maxSelect)} ${String(e.group).toLowerCase()} choice(s).`;
  }
  return `'${String(e.modifier)}' is not an option for ${String(e.item)}.`;
}

// The available choices of the group named in the evidence, e.g. ["Regular", "Large"].
function optionsOf(menu: Menu, e: Record<string, unknown>): string[] {
  const item = menu.items.find((candidate) => candidate.name === e.item);
  const group = item?.modifierGroups.find((candidate) => candidate.name === e.group);
  return group?.modifiers.filter((modifier) => modifier.available).map((modifier) => modifier.name) ?? [];
}

function oneLine(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= MAX_RESULT_LENGTH ? flat : `${flat.slice(0, MAX_RESULT_LENGTH - 3)}...`;
}
