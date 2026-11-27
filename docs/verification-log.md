# Verification log

Claude Code fills this in whenever a doc says **VERIFY**. Use one row per fact, and never delete
a row; add a correction instead.

| Date | Phase | Fact / assumption | How verified (doc URL, captured payload, test) | Result | Code changed? |
|---|---|---|---|---|---|
| 2026-11-27 | 0 | Prisma version + setup style (Prisma 7 config, driver adapter) | npm dist-tags: `latest` = 8.0.0-rc.36 (a release candidate), `prev` = 7.10.1 (stable). Docs: prisma.io/docs/orm/v7, /docs/orm/reference/prisma-config-reference, /docs/guides/upgrade-prisma-orm/v7. Checked locally: `prisma validate`, `prisma generate`, `tsc` pass on Node 26.13.1 | Pinned `prisma`, `@prisma/client`, `@prisma/adapter-pg` at **7.10.1** (exact). Generator `prisma-client` with required `output` (`src/generated/prisma`, git-ignored). The URL lives in `prisma.config.ts` (`datasource.url`); `url`/`directUrl` are no longer in the schema and `directUrl` is removed. Runtime: `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })`. Prisma 7 does not load `.env`: we use Node's `process.loadEnvFile()` instead of the docs' `import "dotenv/config"`. Multi-file schema: `schema: "prisma/schema"` folder, one `.prisma` file per domain. Seeding moved to `migrations.seed` and runs only via `prisma db seed`. Note: prisma's preinstall banner lists Node 20.19+/22.12+/24+ only; 26 works in practice | Yes |
| 2026-11-27 | 0 | Neon pooled vs direct URL with Prisma 7 | Only a v6-labelled Neon page exists (prisma.io/docs/orm/overview/databases/neon); v7 upgrade guide says `directUrl` is removed in favour of `datasource.url` | **Partly verified.** CLI/migrations use `DIRECT_URL` (via `prisma.config.ts`); runtime uses pooled `DATABASE_URL` via `@prisma/adapter-pg`. Not yet run against Neon; re-check in phase 0 when `.env` exists and again in phase 5 | Yes |
| 2026-11-27 | 0 | Follow-up: Neon pooled vs direct URL with Prisma 7 | Real runs against the Neon `dev` and `test` branches (Postgres 18): `prisma migrate deploy` via `DIRECT_URL` (non-pooler host); app, tests and seed via pooled `DATABASE_URL` + `@prisma/adapter-pg`; register/login/logout through the web app | **Works in practice** for phase 0. Branches share the same role and password; only the `ep-...` endpoint differs. `sslmode=verify-full` avoids pg's SSL-mode deprecation warning. Re-check for production in phase 5 | No |
| 2026-11-27 | 1 | Coverage tool version that works with the repo's Vitest and Vite | npm dist-tags on 2026-11-27: `@vitest/coverage-v8` latest = 5.1.2, `vitest` latest = 5.1.2, `vite` latest = 8.4.0. `npm view`: coverage-v8 5.1.2 peers on `vitest` 5.1.2 exactly; vitest 5.1.2 accepts `vite ^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`. Ran `vitest run --coverage` in `packages/verifier` | **Compatible.** Pinned `@vitest/coverage-v8` at **5.1.2** (exact, verifier devDependency). Verifier coverage: 100% lines, 95.8% branches; the 90% line threshold is enforced in `packages/verifier/vitest.config.ts` | Yes |
| | 2 | Location of call id in Vapi payloads (`message.call.id`?) | | | |
| | 2 | `tool-calls` `function.arguments`: object or JSON string? | | | |
| | 2 | `artifact.messages` shape; whether `durationSeconds` is present | | | |
| | 2 | Where the detected language appears in the payload (if it does) | | | |
| | 4 | Default `serverMessages` list | | | |
| | 4 | HMAC signing string: `{timestamp}.{body}` or the bare body | | | |
| | 4 | Whether `server.backoffPlan` can be set via the API or dashboard | | | |
| | 4 | Field name for max call duration | | | |
| | 4 | Whether the `GET /call` object has the same artifact/analysis fields as the report | | | |
| | 4 | Transcribers and Bengali voices actually available in the Vapi dashboard | | | |
| | 4 | Actual free credit amount shown after signup | | | |
| | 5 | Which Neon URL Prisma needs for migrations vs runtime | | | |
| | 5 | Whether the Vercel rewrite keeps the session cookie working | | | |
