# Bangla / Banglish ordering experiment: results

Scripts and setups: `scripts.md`. Calls made on 2026-11-28 in a desktop browser (Vapi web call),
one speaker. Data comes from the captured end-of-call reports and from Readback's findings on the
`dev` database. **Status: T1 done (3 calls); T2 not run yet.**

## Per call

| Setup | Script | Ticket correct? | Item / qty errors | Read-back with total? | Language label | Transcript (1–3) | Latency feel |
|---|---|---|---|---|---|---|---|
| T1 | S1 pure Bangla | No ticket | "কোক" heard as "কম"; agent first offered large fries, caller corrected it | Yes, total wrong: 820 said, 620 correct | `bn` ✔ | 2 | Slow; a fixed ~1.5 s wait before each reply |
| T1 | S2 Banglish | No ticket | None in the items | Yes, total wrong: 480 said, 500 correct | `bn` (Banglish was written in Bengali script, so "mixed" was never seen) | 3 | Slow |
| T1 | S3 Banglish + change | No ticket | The change to 3 burgers is not in the transcript; the order stayed at 2 | Items only, no total | `bn` | 2 | Slow |

No call produced a kitchen ticket. The agent never called `submit_order`. Every call ended with
`customer-ended-call` right after the agent's read-back question, before anyone said "yes".

## What Readback flagged

| Call | Finding | Right? |
|---|---|---|
| S1 | `PRICE_MISMATCH` (stated 820) | ✔ The read-back total was wrong |
| S1 | `TICKET_MISSING` | Partly. No ticket was made, but the call was never confirmed. The analysis LLM still said `orderPlaced: true` |
| S1 | `INVALID_MODIFIER` "বড়", `MISSING_REQUIRED_MODIFIER` Coke size | ✘ False positives: "বড়" means "large" |
| S2 | `TICKET_MISSING` | Partly (same as S1) |
| S2 | `INVALID_MODIFIER` "নো অনিয়ন" and "লার্জ", `MISSING_REQUIRED_MODIFIER` Coke size | ✘ False positives: "no onion" and "large" written in Bengali script |
| S2 | (nothing) | ✘ **Missed**: the wrong total (480). "লার্জ" was not matched, so Readback priced a regular Coke and got 480 too |
| S3 | `TICKET_MISSING` | Partly (same as S1) |
| S3 | `MISSING_REQUIRED_MODIFIER` fries size | ✔ The read-back left out the size |
| S3 | `LOW_MATCH_CONFIDENCE` "ফ্রাইস" → French Fries | ✔ A soft warning; the match was right |
| S3 | (nothing) | ✘ **Missed**: the change to 3 burgers. It was lost in transcription, so no check could see it |

**Readback's score on T1:** 2 wrong read-back totals → 1 caught, 1 missed. 3 unconfirmed orders →
all 3 flagged. 5 false-positive modifier findings.

## Typical failures (transcript excerpts)

- S1: `User: দুইটা গরুর বার্গার আর একটা বড় কম দিন।`: "কোক" (Coke) became "কম" ("less").
- S1: the agent says the total digit by digit and then adds them up out loud. It lands on "আটশো বিশ"
  (820) instead of 620.
- S2: `User: দুইটা চিকেন বার্গার? নো অনিয়ন,`: Banglish words come back in Bengali script.
- S3: `User: করেন। AI: হন। User: করেন।`: the mid-call change did not survive transcription.

## What this says

1. **The biggest Readback gap was modifier aliases.** Menu items had Bangla aliases but modifiers
   didn't, so "বড়", "লার্জ" and "নো অনিয়ন" all failed. That caused all 5 false positives and the
   missed total. **Fixed on 2026-12-01:** modifiers now have aliases, and the Dhaka menu lists
   Bangla and Banglish ones. Replaying the S1 call now gives only the two correct findings
   (`PRICE_MISMATCH` 820 vs 620, `TICKET_MISSING`).
2. **The agent can't add up totals in Bangla.** It adds them up out loud and gets them wrong. Since
   PR #34 (after these calls), every setup gets its total from the `check_order` tool instead.
3. **T1 turn-taking feels slow.** Smart endpointing only supports English, so Bangla calls fall back
   to a fixed wait.

## Caveats

One speaker, 3 calls, browser audio rather than a phone line, and November 2026 versions of Vapi,
Deepgram and Azure voices. Results are dated, not general. Don't read rates from 3 calls.

## Still to do

- T1 ran on the first prompt. Since PR #34 the agent prices through `check_order` and hangs up
  itself, so a fair comparison re-runs **T1 and T2** on the current prompt: 6 calls, about $0.30
  at T1's cost per call.
