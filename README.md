# Readback

**Readback catches the orders an AI phone agent gets wrong, before the restaurant pays for them.**

[**Live demo →**](https://getreadback.vercel.app) · log in with the **Fill in the demo login** button · source: this repo

[![CI](https://github.com/Shanto57575/readback/actions/workflows/ci.yml/badge.svg)](https://github.com/Shanto57575/readback/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![A simulated call becomes a finding with the three-way order diff](docs/demo.gif)

> The demo API runs on a free Render instance. If the first load is slow, it is waking up (up to a minute).

*Case study written December 2026. Numbers below come from this repo's tests and a small, dated experiment.*

---

## The problem

Restaurants are putting AI voice agents on the phone. The costly failures don't show up in the
transcript. They sit in the gap between what the customer asked for, what the agent read back,
and what the kitchen actually got. In June 2024 McDonald's ended its AI drive-thru test with IBM
at about 100 US restaurants after viral videos of orders gaining items nobody asked for
([AP via ABC News](https://abcnews.go.com/US/wireStory/mcdonalds-ending-test-run-ai-powered-drive-thrus-111236274)).

## The idea

Every phone order exists in three versions:

| Version | Where it comes from |
|---|---|
| **Requested** | what the customer said (from the transcript) |
| **Confirmed** | what the agent read back and the customer said yes to |
| **Sent** | the ticket the agent actually sent to the kitchen (`submit_order` tool call) |

Readback checks all three against the restaurant's **real menu** (items, options, sizes, prices,
availability) and turns every difference that costs money into a finding with evidence. The checks
are plain, deterministic TypeScript with tests. It is not an LLM giving the call a score out of 10.

It works at two moments:
- **During the call (prevention):** the agent's `check_order` / `submit_order` tools are validated
  against the menu, and the agent is told exactly what is wrong so it can fix the order.
- **After the call (detection):** the end-of-call report is lined up against the ticket, and a person
  reviews each finding as a real error or a false positive.

## Architecture

```mermaid
flowchart LR
  Caller((Caller)) -- voice --> Vapi[Vapi voice agent]
  Vapi -- "tool calls (during the call)" --> API
  Vapi -- "webhooks (after the call)" --> API
  subgraph Render
    API[Express API] --> V[packages/verifier<br/>pure functions]
    REC[reconciliation job] -- "GET /call" --> Vapi
    REC --> API
  end
  API --> DB[(Neon Postgres)]
  Browser((Reviewer)) --> Web[React app on Vercel]
  Web -- "/api/* rewrite" --> API
```

### Five decisions I'd defend

| Decision | Why | Trade-off |
|---|---|---|
| **Raw-first ingestion.** Every webhook is stored as-is before any parsing, then processed. | A bug in parsing never loses a call; fix the code and reprocess. | More storage, and two steps instead of one. |
| **Dedup per connection.** `unique(connectionId, dedupKey)` on the stored event. | Providers retry; the same report twice must not make two calls or double findings. | The dedup key relies on payload fields, which had to be checked against real payloads. |
| **A pure verifier.** `packages/verifier` has no I/O, no clock, no database. | Same input, same output: easy to test, and the browser runs the same code for the diff view and the phrase tester. | Everything it needs (menu, time) has to be passed in. |
| **Reconciliation instead of trusting webhooks.** A job asks Vapi for ended calls every 15 minutes and on startup. | Webhooks get lost (the free Render instance sleeps). Missed calls are recovered. | Extra API calls, and findings can appear minutes late. |
| **Money as integers.** 1250 means 12.50, in minor units. | No float rounding errors in totals and price checks. | Formatting has to happen at the edges. |

Other things worth a look: tenant scoping (every query filters by the `restaurantId` from the
session, with a test proving restaurant A can't read B's data), provider secrets encrypted at rest
(AES-256-GCM), and a session cookie kept first-party through a Vercel rewrite.

## Results

- **Scenario suite:** 19 phone-call scenarios in `packages/verifier/test/scenarios`, covering all
  **11 finding codes**. A missing finding and an extra (false) finding both fail the test.
- **Tests overall:** 528 passing (verifier 29, shared 136, API 282, web 81), plus typecheck and lint, on
  every PR in GitHub Actions. `main` is protected: PR + green CI required.
- **False-positive rate** from reviewed findings: <!-- TODO(you): fill in from /stats after reviewing the demo findings --> _to be measured on reviewed findings._

### Bangla / Banglish experiment

Dhaka restaurants take phone orders in Bangla and in Bangla-English mix. I tested two Deepgram
settings with real browser calls (full write-up: [`docs/experiment/results.md`](docs/experiment/results.md)).

| Setup | Pure Bangla | Banglish | Banglish + mid-call change |
|---|---|---|---|
| **T1** Nova-3, `language: bn` | ✔ correct ticket | ✔ correct ticket | ✔ correct ticket |
| **T2** Nova-3, `multi` | ✘ heard as Hindi script, no ticket | ✘ caller gave up | not run |

What failed and what fixed it:
- **Totals:** the agent kept adding up Bangla totals wrong (0/3). Moving the maths into a
  `check_order` tool fixed it (3/3).
- **False findings:** modifiers like "বড়" (large) and "নো অনিয়ন" (no onion) were flagged until the
  menu got aliases. That removed all 5 round-one false positives.
- **Readback's own mistake:** a mispronounced word in the post-call summary became 3 false findings.
  Readback now uses the order the agent confirmed through `check_order` as "confirmed" when it exists.

## Limitations (honestly)

- **LLM extraction can be wrong.** The "requested" order is extracted from the transcript by an LLM;
  a bad extraction becomes a bad finding. Human review is part of the design for this reason.
- **Small sample.** One speaker, 8 Bangla calls. Results are dated (Nov–Dec 2026 provider versions),
  not general rates.
- **Browser audio**, not a real phone line.
- **Mock kitchen.** Tickets go to a built-in board, not a real POS.

## What I'd build next if this were real

1. Menu sync from the POS (Toast, Square), so the menu Readback checks against is never stale.
2. Review real call samples with a restaurant partner to tune the checks and measure false positives.
3. Alerts (SMS / Slack) for high-severity findings while the order is still being cooked.

## Run it locally (5 commands)

After you've created `apps/api/.env` (see [Setup](#setup) for the values):

```sh
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev        # API on :4000, web on :5173
pnpm test
```

## Stack

pnpm monorepo · Node 26 · TypeScript (strict) · Express 5 · Zod · Prisma 7 · PostgreSQL on Neon ·
Vite + React 19 · React Router · TanStack Query · Tailwind v4 + shadcn/ui · Vitest + Supertest ·
deployed on Render (API) and Vercel (web), see [`docs/deploy.md`](docs/deploy.md).

```
apps/api            Express API, Prisma schema (one file per domain), migrations, seed
apps/web            React dashboard + landing page
packages/shared     Zod schemas + types used by both
packages/verifier   the order checker (pure)
docs/               design docs, workflow, verification log, experiment
```

## Setup

### 1. Tools

- Node **26** (see `.nvmrc`)
- pnpm **12** (`npm i -g pnpm`, or `corepack enable`); the exact version is pinned in `package.json`

```sh
pnpm install
```

### 2. Database (Neon)

Create a free Neon project (region: Singapore) with three branches:

| Branch | Used for |
|---|---|
| `production` | the deployed app (phase 5) |
| `dev` | your local work (`.env`) |
| `test` | automated tests only (`.env.test`) |

To add a branch: **Branches → Create branch**, parent `production`, and set auto-delete to
**Never**. For each branch, **Connect** gives two URLs: with connection pooling on (host contains
`-pooler`) and off (direct).

### 3. Environment files

Copy [`apps/api/.env.example`](apps/api/.env.example) to `apps/api/.env` and `apps/api/.env.test`.
Both are git-ignored; never commit them.

| Variable | `.env` (dev branch) | `.env.test` (test branch) |
|---|---|---|
| `DATABASE_URL` | dev **pooled** URL | test **pooled** URL |
| `DIRECT_URL` | dev **direct** URL | test **direct** URL |
| `NEON_TEST_ENDPOINT` | not needed | the test branch's `ep-...` id |
| `WEB_ORIGIN` | `http://localhost:5173` | same |
| `SESSION_SECRET` | 64 random hex chars | any 32+ chars |
| `SEED_DEMO_PASSWORD` | password for the demo users | not needed |
| `SECRET_ENC_KEY` | 64 random hex chars (encrypts Vapi secrets) | any 64 hex chars |
| `PUBLIC_API_URL` | empty until phase 4 (tunnel URL) | empty |
| `DEMO_MODE` | `true` to show "Simulate call" (dev and demos only) | not needed |

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
Use `sslmode=verify-full` in the URLs.

### 4. Migrate, seed, run

```sh
pnpm db:migrate   # apply migrations to the dev branch
pnpm db:seed      # Dhaka Burger House (demo@readback.local) + a second restaurant
pnpm dev          # API on http://localhost:4000, web on http://localhost:5173
```

Open http://localhost:5173, then register a restaurant or log in as `demo@readback.local` with
your `SEED_DEMO_PASSWORD`.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | API (tsx watch) + web (Vite, proxies `/api` to the API) |
| `pnpm test` | all tests; API database tests run against the Neon **test** branch |
| `pnpm typecheck` | `tsc` in every package (also regenerates the Prisma client) |
| `pnpm lint` | ESLint over the whole repo |
| `pnpm db:migrate` | `prisma migrate deploy` on the dev branch |
| `pnpm db:seed` | `prisma db seed` (safe to run again) |
| `pnpm replay <fixture>` | POST a Vapi fixture to the local API with valid auth (see below) |
| `pnpm vapi:setup [--transcriber en|T1|T2]` | Create or update the live Vapi assistant from the menu (see below) |
| `pnpm reconcile` | Fetch ended Vapi calls of the last 3 days whose report never arrived (the API also does this every 15 min) |
| `pnpm --filter @readback/api db:migrate:dev` | create a new migration after changing the schema |

## The dashboard

| Page | What it shows |
|---|---|
| `/findings` | Open problems, newest first, in plain words. Filter by severity, problem and date. Review with **Real error** / **False positive**, or the keys `j`/`k` (move), `e`, `f` |
| `/calls` | Every call: time, duration, language, transcriber, findings by severity, ticket status |
| `/calls/:id` | Call facts, the **three-way order diff** (requested / confirmed / sent to kitchen, computed by the verifier in the browser), findings with evidence, transcript, English summary, recording |
| `/tickets` | Mock kitchen board: New → Preparing → Ready → Done |
| `/menu` | Availability toggles, aliases, option groups, **Import JSON**, and **Test a phrase** (runs the verifier in the browser) |
| `/stats` | Calls, orders, % with high-severity findings, value at risk, false-positive rate, top problems |

**Demo mode:** start the API with `DEMO_MODE=true` (for example in `apps/api/.env`). A "Simulate call" box then appears in the sidebar: it pushes one of 11 scenarios (`packages/shared/fixtures/demo-calls.json`) through the real tool and webhook routes, so a demo works with zero voice credit.

### Replaying Vapi calls (no Vapi account needed)

With `pnpm dev` (or the API) running, `pnpm replay` sends a payload from
`apps/api/test/fixtures/vapi/` the way Vapi would. It uses the demo restaurant's connection from
the dev database (and creates one if needed); the secret never leaves your machine.

```sh
pnpm replay tool-calls-valid --call-id demo-1    # submit_order during the call -> ticket
pnpm replay eocr-clean --call-id demo-1          # end-of-call report -> call, snapshots, findings
pnpm replay tool-calls-invalid                   # the agent gets a correction, no ticket
```

Options: `--call-id` replays a fixture as another call, `--email` picks another owner, `--url`
another API base. A fixture can also be given as a path.

### Live Vapi calls

1. Put `VAPI_PRIVATE_KEY` in `apps/api/.env` and `VITE_VAPI_PUBLIC_KEY` in `apps/web/.env`.
2. Open a tunnel to the API: `cloudflared tunnel --url http://localhost:4000`, and put the
   `https://….trycloudflare.com` address in `PUBLIC_API_URL`. The address changes on every run.
3. `pnpm vapi:setup` creates the assistant (prompt with the menu, `submit_order` tool, webhook,
   order extraction, 90 s call cap) and prints `VITE_VAPI_ASSISTANT_ID` for `apps/web/.env`.
   Run it again after the tunnel address, the menu or the transcriber (`--transcriber T1`) changes.
4. Optional, dev only: `VAPI_CAPTURE_DIR=".captures"` saves every real Vapi request body to
   `apps/api/.captures/` (git-ignored; it holds transcripts) for turning into test fixtures.

### About the tests

- API tests are split into `unit` (no database) and `db` (real Postgres).
- The `db` tests **refuse to run** unless `.env.test` points at the Neon test branch
  (`NEON_TEST_ENDPOINT`) and differs from `.env`, because they empty every table.
- CI (GitHub Actions) uses its own Postgres 18 container instead of Neon, enabled by
  `READBACK_CI_DATABASE=1`. Never set that flag locally.

## Contributing

Every change goes through a branch and a pull request; `main` is always deployable. See
[`docs/02-workflow.md`](docs/02-workflow.md) and [`CLAUDE.md`](CLAUDE.md).

## License

[MIT](LICENSE)
