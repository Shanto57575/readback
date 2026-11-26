# Phase 0: Foundation

**Goal:** a monorepo that runs locally with Postgres, Prisma, auth, a restaurant tenant and a
working test setup. No voice features yet.

**Accounts needed:** none. **Estimated time:** 3–5 evenings.

## Tasks

1. **Monorepo.**
   - pnpm workspaces: `apps/api`, `apps/web`, `packages/shared`, `packages/verifier` (an empty
     placeholder for now).
   - A root `tsconfig.base.json` with strict mode.
   - Root scripts: `dev`, `test`, `typecheck`, `lint`, `db:migrate`, `db:seed`.
2. **Neon** (no Docker yet).
   - Use three branches: `main` for production, `dev` for local work, `test` for tests only.
   - `.env` holds `DATABASE_URL` (the dev branch's pooled URL, with `-pooler` in the host) and
     `DIRECT_URL` (the dev branch's direct URL, without `-pooler`, used for migrations).
   - `.env.test` holds the same two variables for the `test` branch.
   - **VERIFY** in the current Prisma 7 docs how to configure pooled versus direct URLs.
   - Tests must refuse to run unless the database host belongs to the test branch. Add a guard
     in the test setup.
3. **Prisma.**
   - Install the **current stable Prisma** and pin exact versions.
   - **VERIFY:** Prisma 7 changed its setup (new generator, config file, driver adapters). Follow
     the current official Postgres quickstart, not old tutorials, and record which setup you used
     in `docs/verification-log.md`.
   - Models for this phase: `Restaurant`, `User`, `Session`. Commit the migration.
4. **`env.ts`** parses `process.env` with Zod and fails fast with a clear error. Add
   `.env.example`.
5. **Express 5 app.**
   - Middleware: `pino-http`, JSON body (except on webhook routes, which need the raw body in
     phase 2), cookie parsing, CORS for `WEB_ORIGIN` with credentials.
   - A central error handler that returns `{ error: { code, message } }`.
   - Zod validation errors return 400.
6. **Auth.**
   - `POST /api/auth/register` creates a restaurant and its owner user in one transaction.
   - `POST /api/auth/login`, `POST /api/auth/logout`.
   - `GET /api/me` returns the user and restaurant.
   - Sessions are a DB row plus an httpOnly cookie (see architecture section 7).
   - `requireAuth` middleware sets `req.auth = { userId, restaurantId }`.
   - Origin check on mutations.
7. **Health:** `GET /api/health` returns `{ ok: true, db: "up" }` after a `SELECT 1`.
8. **Seed:** a demo restaurant, "Dhaka Burger House" in BDT, with owner `demo@readback.local`
   (password from env), plus a second restaurant used for isolation tests.
9. **Web.**
   - Vite + React + Tailwind + shadcn/ui setup.
   - Login and register pages, plus a protected layout with a sidebar placeholder.
   - TanStack Query client and an API helper with `credentials: "include"`.
   - A Vite dev proxy from `/api` to the API.
10. **Tests (Vitest + Supertest):**
    - register then login sets a cookie
    - `/api/me` returns 401 without a session
    - logout invalidates the session
    - an expired session returns 401
    - health check works
    - **tenant isolation:** user A gets 404 when requesting B's restaurant data, using a dummy
      tenant-scoped route like `/api/restaurant`
    - Tests use the Neon `test` branch (`.env.test`) and reset it between files. Run test files
      sequentially to stay light on Neon compute.

## Acceptance criteria / definition of done

- [ ] `pnpm db:migrate && pnpm db:seed && pnpm dev` runs both apps against the Neon dev branch
- [ ] You can register, log in, see the dashboard shell and log out in the browser
- [ ] `pnpm test` and `pnpm typecheck` pass
- [ ] README has the setup steps; `.env.example` is complete
- [ ] Prisma setup and pinned versions are recorded in `docs/verification-log.md`

## Out of scope

Menu, verifier logic, Vapi, webhooks, deployment.

## Self-check questions (answer without AI)

1. Why does the session live in an httpOnly cookie instead of `localStorage`?
2. Where does `restaurantId` come from on a request, and why never from the request body?
3. What does the Origin check protect against?
4. What happens on startup if `DATABASE_URL` is missing, and which file causes it?
5. Why do tests use a separate database?
