# Readback: engineering docs

**Readback** checks orders taken by AI voice agents for restaurants. Every phone order exists in
three versions:

1. **Requested**: what the customer actually asked for (from the transcript)
2. **Confirmed**: what the agent read back and the customer agreed to
3. **Sent**: what was actually sent to the kitchen (the `submit_order` tool call)

Readback checks all three against the restaurant's real menu (items, modifiers, prices,
availability) and flags the differences that cost money: wrong items, a quantity that changed but
never reached the ticket, invalid modifiers, a stated total that doesn't add up, or no read-back
at all. The checks are deterministic, rule-based TypeScript with unit tests. It is not an LLM
grading calls out of 10.

It also checks orders *during* the call. The `submit_order` tool validates against the menu and
tells the agent what is wrong, so the agent can fix the order before the kitchen sees it.

**Second deliverable:** a small, honest, measured experiment on Bangla and Bangla-English
(Banglish) phone ordering. It tests which transcriber settings actually work and publishes the
results.

### What this is not

- Not a regression-testing or simulation platform. Vapi, Retell, Cekura, Hamming and Coval
  already do that.
- Not a generic QA score or sentiment dashboard.
- Not multi-vertical, not multi-provider, not a SaaS with billing.

## How to use these docs with Claude Code

1. Create the repo and copy this folder to `docs/`. Move `CLAUDE.md` to the repo root.
2. **One phase per Claude Code session.** Start each session with:

   ```
   Read CLAUDE.md, docs/00-README.md, docs/01-architecture.md and docs/phase-N.md.
   First give me a short implementation plan and wait for my approval.
   Then implement it, run all tests, and report: what you built, test results,
   anything you could not verify, and anything you changed from the docs.
   ```
3. Read the plan before approving it. If you don't understand a step, ask Claude Code to explain
   it. Don't approve a plan you can't explain.
4. After each phase:
   - run `pnpm test` yourself
   - click through the feature
   - answer the phase's **Self-check questions** without AI
   - commit, then tag it: `git tag phase-N`
5. If Claude Code wants to add a dependency or change the architecture, it must say so and ask
   first. `CLAUDE.md` enforces this.

## Phase map

| # | Phase | Vendor account? | Ends with |
|---|---|---|---|
| 0 | Foundation: monorepo, Postgres, Prisma, auth, restaurant tenant, tests | None | Login works, tenant-scoped API, tests green |
| 1 | Menu + verifier package (the core) | None | `packages/verifier` with fixture scenarios, heavily tested |
| 2 | Ingestion + `submit_order` tool: Vapi webhooks, dedup, 3 snapshots, findings, mock kitchen tickets | None (fixtures) | Replaying fixture calls produces findings and tickets |
| 3 | Review UI: calls, 3-way diff, findings queue, menu editor, stats | None | Full app working on fixture data |
| 4 | Live Vapi + Bangla experiment: web calls, tunnel, reconciliation, experiment protocol | Vapi (free credit) | Real browser calls verified; experiment results recorded |
| 5 | Deploy + write-up + demo kit | Neon, Render, Vercel (free) | Public demo URL, case-study page, 90-second video script |

Phases 0–3 cost nothing and need no voice account.

## Costs and accounts (researched Nov 2026; verify at signup)

| Item | Cost | Notes |
|---|---|---|
| Vapi | Free credit: **$5** on the current pricing page; older docs say $10 | Budget on $5. Older docs say no card is needed; confirm when you sign up. Calls cost $0.05/min plus provider costs; browser (web) calls have no telephony fee. Roughly 40–60 minutes of testing |
| Phone number | Not needed | Browser calls only |
| Neon Postgres | Free | No time limit; scales to zero when idle |
| Render (API) | Free | Sleeps after 15 min idle and takes up to ~1 min to wake. Wake it before every demo |
| Vercel (web) | Free (Hobby) | Non-commercial use only. Fine for a portfolio |
| ngrok / cloudflared | Free | Vapi rejects localhost, so you need a public tunnel |
| Retell | Not used | The adapter interface is kept, but not implemented |

**Rules:**
- Never turn on auto-reload in Vapi.
- Don't add a card just in case.
- Vapi's free tier keeps raw data for 14 days, so store everything in your own database.
- The app enforces its own daily spending guard (`VOICE_DAILY_BUDGET_USD`), because Vapi has no
  documented spending cap.

## Unverified facts

The research could not confirm every Vapi detail, such as some payload fields. Wherever a doc says
**VERIFY**, Claude Code must:
1. check the current docs or log a real payload,
2. record what it found in `docs/verification-log.md`,
3. only then rely on it.

Never guess field names.
