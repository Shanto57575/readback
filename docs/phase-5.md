# Phase 5: Deploy, write-up, and demo kit

**Goal:** a public demo that works reliably, a case-study write-up, and a reusable kit for
tailoring the demo to each target company.

**Accounts needed:** Neon, Render, Vercel (free tiers). **Estimated time:** 3–5 evenings.

## Part A: Deploy

1. **Neon**
   - Use the `main` branch's pooled and direct connection strings.
   - **VERIFY** in the current Prisma docs which URL Prisma needs for migrations versus runtime.
   - Run `prisma migrate deploy` from your machine or the Render build.
2. **Render** (API web service, free; choose the **Singapore** region, the same as Neon)
   - Build: `pnpm install --frozen-lockfile && pnpm --filter api build`. Start:
     `pnpm --filter api start`.
   - Set every env var from architecture section 8. `PUBLIC_API_URL` is the Render URL.
   - The free tier sleeps after 15 min idle and can take about a minute to wake. **Don't build a
     keep-alive pinger.** Instead:
     - open `/api/health` a few minutes before any demo
     - rely on Vapi retries and reconciliation for anything missed while it was asleep
   - **Changed 2026-12-14:** the user chose an external keep-awake ping (cron-job.org →
     `GET /health` every 10 min). No pinger runs inside Readback; see `docs/deploy.md`.
3. **Vercel** (web)
   - Project root `apps/web`. Set the `VITE_*` env vars.
   - **Cookies:** to keep the session cookie first-party, add a rewrite in `vercel.json` from
     `/api/:path*` to `https://<render-app>/api/:path*`, so the browser only ever talks to the
     Vercel origin.
   - **VERIFY** this works with a real login. If it doesn't, fall back to
     `SameSite=None; Secure` cookies with CORS credentials, and document why.
4. **Point Vapi** server and tool URLs at the Render URL. Add the Vercel origin to the public
   key's Allowed Origins.
5. **Seed a demo tenant:**
   - `demo@readback.app` with a read-only demo password shown on the login page
   - the Dhaka Burger House menu
   - about 15 simulated calls covering every finding code
   - Enable `DEMO_MODE` for the Simulate button. Real calls stay behind the budget guard.
6. **Playwright smoke tests** (local, against `pnpm build && pnpm preview`):
   - log in
   - findings queue loads
   - open a call and see the three-way diff
   - mark a false positive and see the stats update
   - the menu phrase tester matches "murgir burger"

## Part B: The write-up (this matters more than extra features)

Write a `README.md` that reads like a case study:
1. **The problem**, in two sentences, with one cited real-world example of voice ordering errors.
2. **The idea:** requested, confirmed and sent; deterministic checks against the menu; prevention
   during the call plus detection after it.
3. **Architecture diagram** and the five decisions you'd defend, each with the trade-off:
   - raw-first ingestion
   - per-connection dedup
   - a pure verifier
   - reconciliation instead of trusting webhooks
   - integer money
4. **Results:**
   - the scenario suite (N scenarios, all codes covered)
   - the Bangla experiment table and its failures
   - the false-positive rate from reviewed findings
5. **Limitations** stated honestly:
   - LLM extraction can be wrong
   - small sample
   - browser audio
   - mock kitchen, no real POS
6. **What I'd build next if this were real:** POS menu sync (Toast/Square), reviewing real call
   samples with a partner, alerting.
7. **Run it locally** in 5 commands.

## Part C: Demo and outreach kit

1. **90-second Loom script:**
   - **0–10 s:** "Voice agents take restaurant orders. The expensive failures aren't in the
     transcript. They're in the gap between what the customer said, what the agent confirmed,
     and what the kitchen got."
   - **10–40 s:** a live call in Banglish, where you change the quantity mid-call and the tool
     rejects an invalid size.
   - **40–70 s:** the findings queue, then a call with a three-way diff highlighting a mismatch.
   - **70–90 s:** one line of results from the experiment, and the offer.
2. **Tailoring checklist** (about 2 hours per target company):
   - Import their public menu with `POST /api/menu/import`, writing the JSON by hand from their
     website.
   - Add 5 scenarios matching their cuisine and typical orders.
   - Rename the demo tenant to their restaurant type, and record a 60-second version.
   - Write an outreach email of at most 120 words **yourself**. Name one specific risk in their
     product and link the demo.
3. **Interview prep:** in `docs/interview-notes.md`, write 10 questions you expect, such as "Why
   not have an LLM judge the calls?", "What happens if the webhook is down?", or "How would this
   scale to 1,000 restaurants?", with your own answers.

## Definition of done

- [ ] The public URL works after a cold start: wake it, log in, simulate a call, see the findings
- [ ] A real browser call against the production deployment works once, end to end
- [ ] Playwright smoke tests pass locally
- [ ] The README case study is complete, honest and dated
- [ ] The Loom is recorded; the tailoring checklist has been tested on one real target menu

## Out of scope

Custom domain (optional), billing, real POS, multiple providers, the RLS stretch goal (do it only
after everything above is done).

## Self-check questions (answer without AI)

1. Why does the Vercel rewrite keep the cookie first-party, and what is the fallback's risk?
2. What happens to a Vapi report sent while Render is asleep, and how is it recovered?
3. Explain the whole system in 60 seconds to a non-technical restaurant owner.
4. Explain it in 3 minutes to a senior engineer, including two trade-offs.
5. What is the single weakest part of the project, and how would you fix it with real data?
