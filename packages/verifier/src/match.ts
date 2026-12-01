import { normalizeText } from "./normalize.js";
import { similarity } from "./similarity.js";
import type { Menu, MenuItem, MenuModifier, MenuModifierGroup } from "./types.js";

// At or above ACCEPT a fuzzy match is trusted. Between REVIEW and ACCEPT it is used but flagged
// for a human (LOW_MATCH_CONFIDENCE). Below REVIEW there is no match (UNKNOWN_ITEM).
export const ACCEPT = 0.85;
export const REVIEW = 0.7;

// "alias" means an exact match after normalization (on an alias or on the name itself).
export type MatchVia = "alias" | "fuzzy";

export type ItemMatch = { item: MenuItem; confidence: number; via: MatchVia };

export type ModifierMatch = {
  modifier: MenuModifier;
  group: MenuModifierGroup;
  confidence: number;
  via: MatchVia;
};

// Order: exact alias, then exact item name, then the best fuzzy score across names and aliases.
// On a fuzzy tie, the item that comes first in the menu wins.
export function matchItem(name: string, menu: Menu): ItemMatch | null {
  const query = normalizeText(name);
  if (query === "") return null;

  const byAlias = menu.items.find((item) =>
    item.aliases.some((alias) => normalizeText(alias) === query),
  );
  if (byAlias) return { item: byAlias, confidence: 1, via: "alias" };

  const byName = menu.items.find((item) => normalizeText(item.name) === query);
  if (byName) return { item: byName, confidence: 1, via: "alias" };

  const best = bestFuzzyMatch(query, menu.items, (item) => [item.name, ...item.aliases]);
  return best ? { item: best.value, confidence: best.score, via: "fuzzy" } : null;
}

// Same idea, but only looks at the modifiers of this one item: exact name or alias, then fuzzy.
export function matchModifier(name: string, item: MenuItem): ModifierMatch | null {
  const query = normalizeText(name);
  if (query === "") return null;

  const options = item.modifierGroups.flatMap((group) =>
    group.modifiers.map((modifier) => ({ modifier, group })),
  );

  const namesOf = (option: { modifier: MenuModifier }) => [option.modifier.name, ...option.modifier.aliases];
  const exact = options.find((option) => namesOf(option).some((text) => normalizeText(text) === query));
  if (exact) return { ...exact, confidence: 1, via: "alias" };

  const best = bestFuzzyMatch(query, options, namesOf);
  return best ? { ...best.value, confidence: best.score, via: "fuzzy" } : null;
}

// Returns the candidate with the highest similarity, or null if nothing reaches REVIEW.
function bestFuzzyMatch<T>(
  query: string,
  candidates: T[],
  textsOf: (candidate: T) => string[],
): { value: T; score: number } | null {
  let best: { value: T; score: number } | null = null;
  for (const candidate of candidates) {
    for (const text of textsOf(candidate)) {
      const score = similarity(query, normalizeText(text));
      if (score >= REVIEW && (best === null || score > best.score)) {
        best = { value: candidate, score };
      }
    }
  }
  return best;
}
