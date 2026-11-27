import { normalizeText } from "@readback/verifier";

// For the "Test a phrase" box only: splits a spoken quantity off the front, so
// "2 ta murgir burger" tests "murgir burger" ×2. The verifier itself never parses sentences:
// orders reach it as lines with numeric quantities (a known limitation, see docs/verifier.md).

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, ekta: 1, ekti: 1, একটা: 1, একটি: 1, এক: 1,
  dui: 2, duita: 2, duiti: 2, দুইটা: 2, দুটো: 2, দুই: 2,
  tin: 3, tinta: 3, তিনটা: 3, তিন: 3,
  char: 4, charta: 4, চারটা: 4, চার: 4,
  one: 1, two: 2, three: 3, four: 4, five: 5,
};

// "2", "2ta", "২টা", "2x", optionally followed by a separate "ta"/"ti"/"টা"/"টি"/"x".
const LEADING_NUMBER = /^(\d+)\s*(?:ta|ti|টা|টি|x)?\s+/;

export function splitQuantity(text: string): { quantity: number; name: string } {
  const normalized = normalizeText(text); // also turns Bangla digits into 0-9
  const numeric = normalized.match(LEADING_NUMBER);
  if (numeric) return { quantity: Number(numeric[1]), name: normalized.slice(numeric[0].length).trim() };

  const [first = "", ...rest] = normalized.split(" ");
  const word = NUMBER_WORDS[first];
  if (word !== undefined && rest.length > 0) return { quantity: word, name: rest.join(" ") };
  return { quantity: 1, name: normalized };
}
