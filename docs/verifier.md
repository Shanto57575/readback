# The verifier (`packages/verifier`)

Pure TypeScript with no dependencies, no I/O and no clock. The same input always gives the same
findings, so every behaviour is checked by plain unit tests and 19 scenario files
(`test/scenarios/*.json`). A test fails the build if `src/` imports anything outside the package
or uses `Date`, `Math.random`, `fetch` or `process`.

## Pipeline

1. **Normalize** (`normalizeText`): NFC, lowercase, Bangla digits ০-৯ → 0-9, punctuation and
   symbols (including the danda `।`) → space, collapse spaces, trim. Bangla vowel signs are kept.
2. **Match an item** (`matchItem`): exact alias, then exact item name, then the best fuzzy
   score over all names and aliases. On a tie, the item listed first on the menu wins.
3. **Fuzzy score**: hand-written Levenshtein over Unicode code points after NFC, and
   `similarity = 1 − distance / longer length`, rounded to 4 decimals so 0.7 is exactly 0.7.
   Code points make a wrong Bangla vowel sign cost one edit rather than a whole letter.
4. **Resolve** (`resolveOrder`): match the modifiers within that item only (exact name or alias,
   then fuzzy over both), check the group
   rules, then compute `unitPrice = basePrice + modifier deltas` and
   `lineTotal = unitPrice × quantity`, all integers in minor units. Lines with the same item and
   the same modifiers are merged. A stated total is compared with the computed total.
5. **Compare** (`compareOrders`): requested vs confirmed, then confirmed vs sent, line by line
   (key = item id + sorted modifier ids). A missing line counts as quantity 0.
6. **Verify a call** (`verifyCall`): resolve each snapshot, compare, check the ticket, merge
   identical findings (evidence lists the snapshots), and sort high → medium → low.

## Thresholds

| Score | Result |
|---|---|
| ≥ 0.85 (`ACCEPT`) | match accepted |
| 0.70 – 0.85 (`REVIEW`) | match used, plus `LOW_MATCH_CONFIDENCE` for a human |
| < 0.70 | `UNKNOWN_ITEM` |

One cut-off would force a choice between missing real errors and inventing them. The middle band
keeps the order flowing while a person checks it; the review results give the false-positive rate.

## Finding codes

| Code | Severity | Fires when |
|---|---|---|
| `UNKNOWN_ITEM` | high | no item scores ≥ 0.70 (the line is dropped) |
| `UNAVAILABLE_ITEM` | high | the item has `available=false` (the line is kept) |
| `INVALID_MODIFIER` | medium | `reason`: `not_on_item`, `unavailable` or `too_many_in_group` |
| `MISSING_REQUIRED_MODIFIER` | medium | a required group has fewer than `max(1, minSelect)` picks |
| `QTY_OUT_OF_RANGE` | medium | quantity is not an integer, ≤ 0, or above 20 (also after merging) |
| `PRICE_MISMATCH` | high | `statedTotal` ≠ computed total |
| `CONFIRMED_DIFFERS_FROM_REQUESTED` | high | one per line that was added, removed or changed |
| `SENT_DIFFERS_FROM_CONFIRMED` | high | the same, between the read-back and the ticket |
| `NO_READBACK` | medium | a ticket was created with no confirmed snapshot |
| `TICKET_MISSING` | high | an order was confirmed but no ticket was created |
| `LOW_MATCH_CONFIDENCE` | low | an item or modifier matched in the review band |

From the **requested** snapshot only `LOW_MATCH_CONFIDENCE` is kept: a customer asking for pizza
is not an error, and an agent who says "sorry, no pizza" did its job. Menu problems count once
they are confirmed or sent. A quantity of 1.5 or −1 is priced at 0 so money stays an integer.

## Known limitations

- **A modifier said inside the item name is moved out**, but only on exact matches: "বড় কোক",
  "large coke" and "coke large" become Coke + Large (`split-name.ts`). Anything fuzzy stays as it
  is, so a real unknown item is still reported.
- **Extraction can be wrong.** Requested (and confirmed, when there was no `check_order` quote) comes from LLM post-call analysis, so a
  finding may be the extractor's mistake. That is why findings go to a review queue.
- **No sentence splitting.** "2 ta murgir burger ar ekta coke" must arrive already split into
  lines with numeric quantities. Words like "ekta" are not parsed.
- **Modifier aliases only cover what the menu lists.** "বড়" matches "Large" because the Dhaka
  menu lists it as an alias; a word that is not listed still falls back to fuzzy spelling.
- **Zero-width joiners** (U+200C/U+200D) are kept, so the same Bangla word typed with and without
  one scores slightly below 1.
- **Fuzzy matching only sees spelling.** "Coke" and "Coca" score high, but so may two different
  short names; short menu names deserve aliases.
- `PRICE_MISMATCH` only counts lines that matched the menu, so an unknown item also makes a
  correct stated total look wrong. The `UNKNOWN_ITEM` finding explains why.
