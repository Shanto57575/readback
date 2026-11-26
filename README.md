# Readback

Readback checks orders taken by AI voice agents for restaurants. It compares what the customer
**asked for**, what the agent **read back**, and what was **sent to the kitchen** against the
real menu, and flags the differences that cost money. See [`docs/00-README.md`](docs/00-README.md).

**Status:** phase 0 (foundation): monorepo, Postgres + Prisma, auth, restaurant tenant, web shell.

## Stack

pnpm monorepo · Node 26 · TypeScript (strict) · Express 5 · Zod · Prisma 7 · PostgreSQL on Neon ·
Vite + React 19 · React Router · TanStack Query · Tailwind v4 + shadcn/ui · Vitest + Supertest.

```
apps/api            Express API, Prisma schema (one file per domain), migrations, seed
apps/web            React dashboard
packages/shared     Zod schemas + types used by both
packages/verifier   the order checker (phase 1)
docs/               design docs, workflow, verification log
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
| `pnpm --filter @readback/api db:migrate:dev` | create a new migration after changing the schema |

### About the tests

- API tests are split into `unit` (no database) and `db` (real Postgres).
- The `db` tests **refuse to run** unless `.env.test` points at the Neon test branch
  (`NEON_TEST_ENDPOINT`) and differs from `.env`, because they empty every table.
- CI (GitHub Actions) uses its own Postgres 18 container instead of Neon, enabled by
  `READBACK_CI_DATABASE=1`. Never set that flag locally.

## Contributing

Every change goes through a branch and a pull request; `main` is always deployable. See
[`docs/02-workflow.md`](docs/02-workflow.md) and [`CLAUDE.md`](CLAUDE.md).
