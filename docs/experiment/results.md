# Bangla / Banglish ordering experiment: results

Scripts and setups: `scripts.md`. One speaker, desktop browser (Vapi web call). Data comes from
the captured end-of-call reports and tool calls, and from Readback's findings on the `dev`
database. **Status: done** (2026-12-01).

## Answer

**Use T1 (Deepgram Nova-3, `language: bn`).** On the current agent it produced the correct
kitchen ticket for all 3 scripts, including the mid-call change. **T2 (`multi`) is unusable for
Bangla:** it writes Bangla speech in Hindi (Devanagari) script, so the agent guesses. This matches
Deepgram's documented `multi` language list, which has Hindi but not Bengali.

## Round 2: current agent (2026-12-01)

The agent gets totals from `check_order`, waits for "yes", calls `submit_order` and hangs up
itself (PR #34). Menu with modifier aliases (PR #37). Cost: 5 calls, $0.40.

| Setup | Script | Ticket | Correct? | Read-back with total? | Transcript (1–3) | Notes |
|---|---|---|---|---|---|---|
| T1 | S1 pure Bangla | 2 Beef Burger, Large Coke, 620 | ✔ | Yes, 620 ✔ | 2 | First try heard as "কুরুর বার্গার… পরকক"; the agent asked and the caller repeated |
| T1 | S2 Banglish | 2 Chicken Burger (No Onion), Large Coke, 500 | ✔ | Yes, 500 ✔ | 2 | The agent spoke one English sentence in Bengali script ("ইউ অর্ডার টু চিকেন বজার্স…") |
| T1 | S3 Banglish + change | 3 Spicy Chicken Burger, Regular Fries, 850 | ✔ | Yes, 850 ✔ | 3 | The change to 3 was understood |
| T2 | S1 pure Bangla | none (caller hung up) | ✘ | Yes, wrong: 2 Double Beef Burger | 1 | `User: ट्वीटे को रूबरगर…`: Bangla came back as Hindi script |
| T2 | S2 Banglish | none (caller gave up after 19 s) | ✘ | No | 1 | `User: ट्रीटक और burger…` |

T2 S3 was not called: two calls were enough to show it fails.

**Still rough on T1 (agent quality, not Readback):** it reads the order back twice ("ঠিক আছে?"
then "আর কিছু লাগবে?"), says "এক মুহূর্ত" before every tool call, and says goodbye twice.
Turn-taking has a fixed wait, because smart endpointing only supports English.

### What Readback flagged (round 2)

| Call | Finding | Right? |
|---|---|---|
| T1 S1 | `UNKNOWN_ITEM` "বট কোক", `PRICE_MISMATCH` 620 vs 560, `SENT_DIFFERS_FROM_CONFIRMED` Coke | ✘ All three false. The agent mispronounced "বড় কোক" as "বট কোক"; the post-call analysis copied that into the confirmed order, and Readback trusted it. The ticket was right |
| T1 S2 | `LOW_MATCH_CONFIDENCE` "লার্চ" → Large | ✔ A soft warning; the match was right |
| T1 S3 | `LOW_MATCH_CONFIDENCE` "ফ্রাইস" → French Fries | ✔ A soft warning; the match was right |
| T2 S1 | `UNKNOWN_ITEM`, `PRICE_MISMATCH`, 2 × `CONFIRMED_DIFFERS_FROM_REQUESTED`, `TICKET_MISSING` | ✔ The call really went wrong: the wrong burger was read back and no ticket was made |
| T2 S2 | none | ✔ Nothing was ordered or confirmed |

**Lesson:** the "confirmed" order came from the post-call LLM reading the transcript, so a
mispronounced word became 3 false findings. The agent had already confirmed the exact order
through `check_order` (menu names, prices, and the customer said yes to it). Readback should use
that as "confirmed" when it exists. Fixed in the PR after this one.

## Round 1: first agent (2026-11-28)

The agent added up totals itself, and the menu had no modifier aliases. 3 T1 calls, $0.15.

| Script | Ticket | Read-back with total? | What went wrong |
|---|---|---|---|
| S1 pure Bangla | none | Yes, wrong: 820 said, 620 correct | "কোক" heard as "কম"; the caller hung up before saying yes |
| S2 Banglish | none | Yes, wrong: 480 said, 500 correct | the caller hung up before saying yes |
| S3 Banglish + change | none | Items only | the change to 3 is not in the transcript |

Readback: 2 wrong totals → 1 caught, 1 missed. 3 unconfirmed orders → all flagged, as `TICKET_MISSING`,
although nobody had said yes. 5 false modifier findings ("বড়", "লার্জ", "নো অনিয়ন"), because
modifiers had no aliases. Replaying S1 after PR #37 gives only the two correct findings.

## What changed between rounds, and why it worked

1. **Totals from a tool.** The agent kept getting Bangla totals wrong; `check_order` fixed that (0/3 → 3/3).
2. **The agent waits for "yes" and hangs up itself.** Round 1 calls ended before confirmation.
3. **Modifier aliases.** Removed all 5 round-1 false positives.

## Caveats

One speaker, 8 Bangla calls in total, browser audio rather than a phone line, and November–December
2026 versions of Vapi, Deepgram and Azure voices. Results are dated, not general. Don't read
rates from this. `language-change-detected` never arrived, not even on T2, so the detected
language still comes only from the post-call analysis.
