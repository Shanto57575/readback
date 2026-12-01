import { matchItem, matchModifier } from "./match.js";
import { normalizeText } from "./normalize.js";
import type { ExtractedLine, Menu } from "./types.js";

// "বড় কোক", "large coke" or "coke large": an item said together with one of its modifiers. The
// post-call extraction sometimes leaves the modifier inside the item name, which turns a correct
// order into a "different" one. This moves it to the modifiers, but only when:
//   - the whole name is not already an exact item name or alias, and
//   - after the split, both parts match exactly (name or alias), the modifier on that item.
// No fuzzy guessing, so a real unknown item stays unknown.
export function moveModifierOutOfName(line: ExtractedLine, menu: Menu): ExtractedLine {
  if (matchItem(line.name, menu)?.via === "alias") return line;

  const words = normalizeText(line.name).split(" ");
  for (let cut = 1; cut < words.length; cut++) {
    const front = words.slice(0, cut).join(" ");
    const back = words.slice(cut).join(" ");
    for (const [itemPart, modifierPart] of [[back, front], [front, back]] as const) {
      const item = matchItem(itemPart, menu);
      if (item?.via !== "alias") continue;
      if (matchModifier(modifierPart, item.item)?.via !== "alias") continue;
      return { ...line, name: itemPart, modifiers: [...line.modifiers, modifierPart] };
    }
  }
  return line;
}
