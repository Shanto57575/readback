# CLAUDE.md: Readback repo rules

Project: Readback checks orders taken by AI voice agents for restaurants. Read
`docs/00-README.md` and `docs/01-architecture.md` before any work.

## Stack (don't change it without asking)
- **Monorepo:** pnpm workspaces with `apps/api`, `apps/web`, `packages/shared`, `packages/verifier`
- **API (`apps/api`):** Node 26 (LTS), TypeScript (strict), Express 5, Zod, Prisma, PostgreSQL, pino
- **Web (`apps/web`):** Vite, React, TypeScript, React Router, TanStack Query, Tailwind, shadcn/ui
- **Tests:** Vitest. Supertest for the API. A few Playwright smoke tests in phase 5
- **Database:** Neon Postgres (Singapore), with branches `main` (production), `dev` (daily work) and `test` (automated tests only). Docker comes later, after launch

## Rules
1. **Plan first.** Give a short plan and wait for approval before writing code.
2. **Work in one phase only.** Don't build anything listed under "Out of scope".
3. **No new dependencies without asking.** Prefer small hand-written code over a library when it
   is under about 50 lines.
4. **Keep it small and readable.** Files under about 200 lines, functions under about 40 lines, and
   descriptive names. The human must be able to explain every line, so no clever abstractions.
5. **`packages/verifier` is pure.** No I/O, no database, no network, no `Date.now()` unless it is
   passed in. Same input gives the same output.
6. **Tenant scoping.** Every query on tenant data filters by `restaurantId`, taken from the
   session. Never take it from the request body.
7. **Money is stored as integers in minor units** (e.g. 1250 = 12.50). Never use floats for money.
8. **Tests are required.** Every feature needs tests. Run `pnpm test` and `pnpm typecheck` before
   saying a task is done. Never claim something works without running it.
9. **Never invent API fields.** For anything marked VERIFY in the docs, check it, log a real
   payload, and record the result in `docs/verification-log.md`.
10. **Secrets go in `.env` only.** Commit `.env.example`, never `.env`. Never log secrets or full
    webhook headers.
11. **When done, report:** what you built, the test output, what you couldn't verify, and any
    differences from the docs.
12. **Git workflow:** follow `docs/02-workflow.md`. Never commit to `main`; one branch and one PR
    per feature; stop and wait for review before merging.
