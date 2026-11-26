# Phase 1: Menu + verifier (the core)

**Goal:** the menu as the source of truth, and `packages/verifier`, a pure, heavily tested
library that resolves orders against the menu and finds discrepancies. **This is the code you
must be able to explain best.** An interviewer will spend most of their time here.

**Accounts needed:** none. **Estimated time:** 5–7 evenings. Matching is where the edge cases are.

## Tasks

### A. Menu data (API)

1. Prisma models: `MenuItem`, `MenuAlias`, `ModifierGroup`, `Modifier` (see the architecture
   doc). Prices are integers in minor units.
2. CRUD routes under `/api/menu`, all tenant-scoped:
   - `GET /api/menu` returns the full menu tree
   - create, update and delete items, aliases, groups and modifiers
   - `PATCH /api/menu/items/:id/availability`
   - Validate request bodies with Zod schemas from `packages/shared`.
3. `POST /api/menu/import` accepts a JSON file matching `MenuImportSchema` and replaces the
   menu in one transaction. This is how you'll load a target company's menu fast during
   outreach.
4. Seed the "Dhaka Burger House" menu:
   - About 12 items: burgers, fries, drinks, a combo.
   - Required **size** groups on drinks and fries.
   - Optional modifiers: extra cheese +40, no onion 0.
   - One unavailable item.
   - **Aliases in English, Bangla script and Banglish**, for example:
     - Chicken Burger: "chicken burger", "চিকেন বার্গার", "murgir burger"
     - Coke: "coke", "coca cola", "কোক"

### B. `packages/verifier` (pure TypeScript, no dependencies)

Use the types and finding codes in the architecture doc, section 5.

1. **`normalize.ts`**
   - `normalizeText(s)`: NFC, lowercase, trim, collapse whitespace, strip punctuation, convert
     Bangla digits ০-৯ to 0-9.
   - Unit-test it with English, Bangla and mixed strings.
2. **`similarity.ts`**
   - A hand-written Levenshtein distance plus `similarity(a, b) = 1 - dist / maxLen`.
   - Test it, including Bangla strings. Bengali uses combining marks, so compare by code points
     after NFC and document that choice.
3. **`match.ts`**
   - `matchItem(name, menu)` returns `{ item, confidence, via: "alias" | "fuzzy" } | null`.
   - Order: exact normalized alias, then exact normalized item name, then the best fuzzy match
     across names and aliases.
   - Thresholds are exported constants: `ACCEPT = 0.85`, `REVIEW = 0.70`.
   - `matchModifier(name, item)` works the same way, but only within that item's groups.
4. **`resolve.ts`**
   - `resolveOrder(order, menu)` maps each line to a `ResolvedLine`, computes unit and line
     totals, and emits these findings: `UNKNOWN_ITEM`, `UNAVAILABLE_ITEM`, `INVALID_MODIFIER`,
     `MISSING_REQUIRED_MODIFIER`, `QTY_OUT_OF_RANGE`, `LOW_MATCH_CONFIDENCE`, and
     `PRICE_MISMATCH` when `statedTotal` is present and differs from the computed total.
   - Lines for the same item with the same modifiers are merged by summing their quantities.
5. **`compare.ts`**
   - `compareOrders(a, b, labels)` compares two resolved orders by key
     (`menuItemId + sorted modifierIds`).
   - It reports added, removed and quantity-changed lines, with evidence like
     `{ key, name, [labelA]: 2, [labelB]: 3 }`.
6. **`verifyCall.ts`**
   - `verifyCall({ requested, confirmed, sent, menu, ticketCreated })`:
     - Resolves each snapshot that exists.
     - Compares requested with confirmed, giving `CONFIRMED_DIFFERS_FROM_REQUESTED`.
     - Compares confirmed with sent, giving `SENT_DIFFERS_FROM_CONFIRMED`.
     - Emits `NO_READBACK` if a ticket was sent without a confirmed snapshot.
     - Emits `TICKET_MISSING` if an order was confirmed but no ticket was created.
   - It de-duplicates findings and sorts them by severity.
7. **`index.ts`** exports only the public functions and types.

### C. Scenario suite (`packages/verifier/test/scenarios/*.json`)

Each scenario file has `{ name, menu: "dhaka-burger-house", requested, confirmed, sent,
ticketCreated, expectedFindingCodes[] }`. A single test runner loads every scenario and asserts
that the finding codes match exactly. Write at least 15:

1. Clean English order, no findings
2. Clean **Bangla-script** order matched by aliases
3. Clean **Banglish** order ("2 ta murgir burger ar ekta coke")
4. Quantity changed mid-call: requested 3, confirmed 3, sent 2, giving `SENT_DIFFERS_FROM_CONFIRMED`
5. Agent read back the wrong item, giving `CONFIRMED_DIFFERS_FROM_REQUESTED`
6. Unavailable item ordered and sent anyway
7. Unknown item ("pizza" at a burger shop)
8. Drink without a required size
9. Modifier from another item ("extra cheese" on a Coke)
10. Stated total wrong, giving `PRICE_MISMATCH`
11. Ticket sent with no read-back, giving `NO_READBACK`
12. Confirmed but no ticket, giving `TICKET_MISSING`
13. Typo/fuzzy match in the review band, giving `LOW_MATCH_CONFIDENCE`
14. Quantity 0 or 50, giving `QTY_OUT_OF_RANGE`
15. Duplicate lines merged, no false finding

## Acceptance criteria / definition of done

- [ ] All scenarios pass. Unit tests cover normalize, similarity, match, resolve, compare and
      verifyCall
- [ ] Coverage of `packages/verifier` is at least 90% lines (`vitest --coverage`)
- [ ] The verifier has no imports from the API, Prisma or Node I/O modules
- [ ] The menu CRUD and import API is tested, including tenant isolation
- [ ] `docs/verifier.md` explains in under one page: the pipeline, the thresholds and why, each
      finding code, and known limitations

## Out of scope

Webhooks, Vapi, UI (beyond nothing), LLM calls of any kind.

## Self-check questions (answer without AI)

1. Walk through what happens to "2 ta murgir burger" from raw string to `ResolvedLine`.
2. Why is the fuzzy threshold split into accept and review bands instead of one cut-off?
3. Why is the verifier pure, and what does that make easy to test?
4. Why is money stored as integers? Give a float bug example.
5. Two lines "Chicken Burger + extra cheese" and "Chicken Burger" are not merged. Why is that
   correct?
