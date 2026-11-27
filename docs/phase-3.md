# Phase 3: Review UI

**Goal:** a focused dashboard where a restaurant operator, or the agency running the agent, can
see which orders went wrong, why, and mark each finding as a real error or a false positive.
Everything runs on fixture data.

**Accounts needed:** none. **Estimated time:** 4–6 evenings.

## Design principles

- **Lead with problems, not calls.** The home page is the findings queue.
- **Every finding shows its evidence.** No scores without reasons.
- **Keep it plain and fast.** Use shadcn tables, badges and cards. No charts library unless a
  chart truly helps; simple stat cards are enough.

## Pages

1. **Findings queue** (`/`, the home page)
   - Open findings, newest first.
   - Filters: severity, code, date range.
   - Each row shows the severity badge, the code in plain words (e.g. "Kitchen got a different
     quantity"), the call time, the short message, and a link to the call.
   - Inline actions: **Real error** / **False positive**.
2. **Calls list** (`/calls`)
   - Columns: time, duration, detected language, transcriber config label, number of findings by
     severity, ticket status.
   - Filters: has findings, language, date range.
   - Cursor pagination.
3. **Call detail** (`/calls/:id`), the most important screen:
   - Header: time, duration, ended reason, language, cost.
   - **Three-way order diff:** three columns, Requested / Confirmed / Sent to kitchen.
     - Lines are aligned by menu item.
     - Mismatched quantities, missing lines and extra lines are highlighted.
     - Totals are shown under each column, with the stated total next to the computed total.
   - Findings list with evidence and review buttons.
   - Transcript, shown in the original language exactly as stored, with an English summary
     beside it.
   - Recording player, if a recording URL is stored.
4. **Kitchen tickets** (`/tickets`): a simple board with columns New, Preparing, Ready, Done, and
   buttons to move a ticket forward. This is the mock KDS.
5. **Menu** (`/menu`):
   - Item list with availability toggles, plus an alias editor (add Bangla and Banglish aliases).
   - Modifier groups.
   - **Import JSON** button.
   - **"Test a phrase"** box: type "2 ta murgir burger" and see the match result and confidence
     from the verifier. It runs in the browser by importing `packages/verifier`, so no API call is
     needed. It's great in demos.
6. **Stats** (`/stats`), as simple cards for the selected range:
   - total calls
   - orders submitted
   - % of calls with high-severity findings
   - top 5 finding codes
   - **reviewed findings: real-error count and false-positive rate**
   - estimated value at risk (sum of the totals of orders with a high-severity finding)
   - The API endpoint is `GET /api/stats?from=&to=`.
7. **Demo mode** (dev and demo only): a "Simulate call" button that picks a fixture scenario and
   runs it through the real webhook and tool pipeline via the replay logic. The demo then works
   even with zero voice credit. Hide it behind `DEMO_MODE=true`.

## Tasks

- TanStack Query hooks per resource in `apps/web/src/api/`, with types from `packages/shared`.
- Loading, empty and error states on every page.
- An `OrderDiff` component with unit tests (Vitest + React Testing Library) for alignment and
  highlighting.
- Keyboard-friendly review: `j`/`k` to move through findings, `e` for real error, `f` for false
  positive. Optional, but nice in a demo.
- A mobile-tolerant layout. It doesn't need to be perfect, but it must not break.

## Definition of done

- [x] With the seed data plus about 10 simulated calls, every page works and looks clean
- [x] Reviewing a finding updates the stats false-positive rate
- [x] The `OrderDiff` tests pass; API stats tests pass, including tenant isolation
- [x] `pnpm test`, `pnpm typecheck` and `pnpm build` all pass

## Out of scope

Live Vapi, auth beyond phase 0, charts libraries, real-time updates (refetching on focus or every
30 s is enough).

## Self-check questions (answer without AI)

1. Why is the findings queue the home page instead of the calls list?
2. How does `OrderDiff` align lines between the three snapshots?
3. Why can the phrase tester run in the browser? What does that say about the verifier's design?
4. How is the false-positive rate computed, and why does it matter more than "number of
   findings"?
5. Where does server state live versus UI state in this app?
