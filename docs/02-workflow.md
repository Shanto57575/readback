# 02: Git and review workflow

These rules apply to the whole project, for humans and for Claude Code.

## Branches

- `main` is always deployable. **Never commit directly to `main`.**
- One branch per feature or fix. The prefix carries the phase number:
  - `feat/p0-monorepo`, `feat/p0-auth`, `feat/p1-verifier`, ...
  - `fix/p0-session-expiry`, `docs/p0-readme`, `chore/p0-repo-setup`
- Branches are short-lived and are deleted after they are merged.

## Commits

- Small commits that each do one thing.
- [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `test:`,
  `docs:`, `chore:`, `refactor:`. Example: `feat: add requireAuth middleware`.
- Never commit secrets. `.env` and `.env.*` are ignored; only `.env.example` is committed.

## The loop for every feature

1. `git checkout main && git pull`
2. `git checkout -b feat/pN-<name>`
3. Implement, with tests.
4. Run `pnpm test` and `pnpm typecheck` locally. Both must pass.
5. `git push -u origin <branch>`
6. `gh pr create` with a body that covers:
   - **What changed**
   - **How it was tested** (commands run and their result)
   - **Not verified** (anything that could not be checked, and why)
7. **Stop and wait for the human review.** Claude Code never merges its own PR without approval.
8. After approval: squash-merge (`gh pr merge --squash --delete-branch`), then
   `git checkout main && git pull`.

## End of a phase

When every checkbox in `docs/phase-N.md` is done and merged:

```
git checkout main && git pull
git tag phase-N
git push origin phase-N
```

## CI

`.github/workflows/ci.yml` runs on every pull request and on every push to `main`:
`pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.

- CI uses a **Postgres 16 service container**, never Neon. CI never touches the Neon branches or
  uses Neon compute.
- Local test runs use the Neon `test` branch (`.env.test`). The test setup has a guard that
  refuses to run unless the database host belongs to the Neon test branch.
- The only exception to that guard is CI: when `READBACK_CI_DATABASE=1` is set **and** the
  database host is `localhost` or `127.0.0.1`, the guard allows the run. Never set this flag
  locally.

## Branch protection

`main` should require a pull request and a passing CI check before merging. If the GitHub plan
does not allow branch protection on a private repo, the rule still applies; it is just enforced
by discipline instead of by GitHub.
