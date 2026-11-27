import { makeFinding } from "./findings.js";
import { ACCEPT, matchModifier, type ModifierMatch } from "./match.js";
import type { Finding, MenuItem } from "./types.js";

export type ResolvedModifiers = {
  modifierIds: string[]; // sorted, so the same choice always gives the same line key
  priceDelta: number; // sum of the chosen modifiers' price deltas, minor units
  findings: Finding[];
};

// Matches the spoken modifier names against one menu item and checks its group rules.
// Unavailable modifiers are flagged but kept, like unavailable items, so comparisons still see
// them. The same modifier said twice counts once.
export function resolveModifiers(names: string[], item: MenuItem): ResolvedModifiers {
  const findings: Finding[] = [];
  const chosen = new Map<string, ModifierMatch>();

  for (const name of names) {
    const match = matchModifier(name, item);
    if (!match) {
      findings.push(invalidModifier(item, name, "not_on_item"));
      continue;
    }
    if (match.via === "fuzzy" && match.confidence < ACCEPT) {
      findings.push(lowConfidenceModifier(name, match));
    }
    if (!match.modifier.available) findings.push(invalidModifier(item, name, "unavailable"));
    chosen.set(match.modifier.id, match);
  }

  const picks = [...chosen.values()];
  findings.push(...checkGroupRules(item, picks));

  return {
    modifierIds: picks.map((pick) => pick.modifier.id).sort(),
    priceDelta: picks.reduce((sum, pick) => sum + pick.modifier.priceDelta, 0),
    findings,
  };
}

// A required group needs at least max(1, minSelect) picks; no group may exceed maxSelect.
function checkGroupRules(item: MenuItem, picks: ModifierMatch[]): Finding[] {
  const findings: Finding[] = [];
  for (const group of item.modifierGroups) {
    const selected = picks.filter((pick) => pick.group.id === group.id).length;
    const minSelect = Math.max(1, group.minSelect);

    if (group.required && selected < minSelect) {
      findings.push(
        makeFinding("MISSING_REQUIRED_MODIFIER", `${item.name} needs a ${group.name} choice`, {
          item: item.name,
          group: group.name,
          minSelect,
          selected,
        }),
      );
    }
    if (selected > group.maxSelect) {
      findings.push(
        makeFinding(
          "INVALID_MODIFIER",
          `${item.name} allows at most ${group.maxSelect} ${group.name} choice(s)`,
          { item: item.name, group: group.name, reason: "too_many_in_group", maxSelect: group.maxSelect, selected },
        ),
      );
    }
  }
  return findings;
}

type InvalidReason = "not_on_item" | "unavailable";

function invalidModifier(item: MenuItem, modifier: string, reason: InvalidReason): Finding {
  const why = reason === "not_on_item" ? `is not a modifier of ${item.name}` : "is unavailable";
  return makeFinding("INVALID_MODIFIER", `"${modifier}" ${why}`, {
    item: item.name,
    modifier,
    reason,
  });
}

function lowConfidenceModifier(input: string, match: ModifierMatch): Finding {
  return makeFinding(
    "LOW_MATCH_CONFIDENCE",
    `Modifier "${input}" was matched to "${match.modifier.name}" with low confidence`,
    { kind: "modifier", input, matched: match.modifier.name, confidence: match.confidence },
  );
}
