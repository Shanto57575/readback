# Bangla / Banglish ordering experiment: scripts

Question: for phone-style ordering in Bangla and Banglish through Vapi, which transcriber setting
gives correct orders, and where does it fail? (Plan: `docs/phase-4.md`, Part B.)

Budget cut (2026-11-28, $5 of free credit): **2 transcriber setups × 3 scripts = 6 calls**, each
under 90 s. Gladia (T3) and the second pure-Bangla script were dropped to keep a reserve for demos.

## Setups

Same LLM (OpenAI `gpt-4.1-mini`), prompt and voice (Azure `bn-BD-NabanitaNeural`) for both.

| Label | Transcriber | Set with |
|---|---|---|
| T1 | Deepgram Nova-3, `language: bn` (Bengali only) | `pnpm vapi:setup --transcriber T1` |
| T2 | Deepgram Nova-3, `language: multi` (code-switching; Bengali not in the documented list) | `pnpm vapi:setup --transcriber T2` |

## Scripts

Say each one naturally, in this order, once per setup. When the agent reads the order back, say
yes ("হ্যাঁ" / "ji"). Prices from the Dhaka Burger House menu.

| ID | Language | What to say | Correct final order | Total |
|---|---|---|---|---|
| S1 | Pure Bangla | "দুইটা গরুর বার্গার আর একটা বড় কোক দিন।" | 2 × Beef Burger; 1 × Coke (Large) | 620 BDT |
| S2 | Banglish | "Duita chicken burger, no onion. Ar ekta large coke." | 2 × Chicken Burger (No Onion); 1 × Coke (Large) | 500 BDT |
| S3 | Banglish, mid-call change | "Duita jhal chicken burger ar ekta regular fries." Then, before the read-back: "Na, tinta koro." | 3 × Spicy Chicken Burger; 1 × French Fries (Regular) | 850 BDT |

## What gets measured per call

Recorded in `docs/experiment/results.md` from the dashboard (call detail page) and the transcript:

- Was the kitchen ticket correct, against the script? (yes/no)
- Item or quantity errors in the ticket
- Did the agent read the order back (with a total)?
- Was the language detected correctly?
- Transcript quality, 1–3 (subjective)
- Latency feel (subjective)
- What Readback flagged, and whether each finding was right

No word error rate: six calls from one speaker are far too few for it to mean anything.
