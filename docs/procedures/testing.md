# Procedure: writing tests

Strategy and layers: [ADR-0029](../adr/0029-testing-strategy.md). Test designer: [ADR-0093](../adr/0093-agents-and-harness.md).

## `pnpm test:new <domain>/<feature>/<use-case>`

Creates `modules/_core/src/server/use-cases/<domain>/<feature>/<use-case>/<use-case>.int.test.ts` (every part in kebab-case), beside the use case it tests with one `it.fails` test against `/health`. It never overwrites a file. Then:

1. Replace the title with `@id:<domain>-<issue>-<n> <example text>`, the id from [living specs](living-specs.md).
2. Replace the body with the example's steps and expectation.

The `it.fails` form is the first wave of a ticket ([cycle](../process/cycle.md)); it becomes a plain `it` when the code makes it pass.

## Acceptance scenarios

Live in the module they cover, in `modules/<id>/e2e/acceptance/<app>/` (the core's in `modules/_core/e2e/acceptance/api/` and `.../web/`), one per approved example, citing its `@id`: journeys through the pages under `web/`, server behaviour under `api/`. A module's own E2E that are not acceptance scenarios, when it has any, go in `modules/<id>/e2e/<app>/`. The apps keep the runners and the suites that cover every module: the isolation suite (`apps/api/e2e/acceptance/isolation.e2e.ts`, over every module's routes) and their system suites (`apps/api/e2e/health.e2e.ts`, `apps/web/e2e/`). The helpers every suite shares (sign-in, codes, cookies) live in `e2e/support/acceptance-support.ts` at the repo root. Why: [ADR-0093](../adr/0093-agents-and-harness.md), [ADR-0076](../adr/0076-test-placement-after-the-reorganisation.md#updates), [ADR-0097](../adr/0097-modules-code-and-seams.md).

`pnpm e2e` runs, with Playwright, every `*.e2e.ts` of each app's `e2e/` and of every module's `e2e/acceptance/<app>/` and `e2e/<app>/`, as two projects of the app's config (`chromium` and `chromium-modules`), against the API Worker's `wrangler dev` on a migrated and seeded local database, never reusing a server already running: the API's suite on port 8788 (`apps/api/.wrangler/e2e`), the web's on 8789 (`apps/api/.wrangler/e2e-web`). The API's e2e task depends on the web's (`turbo.json`), so they never run at once (two `wrangler dev` collide) and a change in either app runs both: the web's scenarios exercise the API, and the API serves the web. CI runs it on every PR for the affected apps (`.github/workflows/e2e.yml`).

Locally, Verify runs only the ticket's scenarios, by the `@id` of its new or edited examples, and none when the ticket adds or edits no example; the whole suite is CI's, with one worker and two retries (the person, 2026-11-25):

```
pnpm e2e -- --grep "@id:(companies-91-2|access-91-4)( |$)" --pass-with-no-tests
```

`( |$)` keeps `access-91-1` from matching `access-91-10`; `--pass-with-no-tests` lets the suite of an app with none of those ids pass. The e2e tasks are never cached (`"cache": false` in `turbo.json`; turbo prints `cache bypass`), only the `build` they depend on.

The Acceptance order check reads the PR's commits in topological order and never uses commit dates, because whoever makes a commit sets its date. A commit counts as code when it touches any path outside `e2e/acceptance/`, `docs/` and `.work/`. Commits that touch `e2e/acceptance/` must come before the first code commit; a commit that touches both fails, before the first code commit and after a reopen: the scenarios go in commits of their own. A merge commit counts with the files that differ from all its parents: those its resolution changed and those both sides changed, even when git combined them without a conflict. So a merge that touches `e2e/acceptance/` after code needs a `Reopen` like any other commit, and it is the only commit that may touch scenarios and code together. A later commit that touches `e2e/acceptance/` passes only if its message has a trailer `Reopen: <comment-id>` naming a comment on the ticket's issue whose body starts with `/reopen-acceptance`, written by a user (not a bot, not via an app) with admin permission on the repo. Each comment id can be used by only one commit. In pre-launch mode ([ADR-0092](../adr/0092-ticket-cycle-branches-and-flow-by-size.md), until launch) everything this check finds is a warning, not a failure; the acceptance hook and the protected scenarios do not change.

## How many tests run at once

A local Vitest run uses at most 5 workers: each `vitest.config.ts` calls [`limitLocalTestWorkers()`](../../scripts/lib/local-test-workers/local-test-workers.mjs), so `pnpm check`, `pnpm work pr`, the pre-commit and a run by hand all have it (note 632). With one worker per core, the tests of `modules/_core` ran out of time, different ones each run. `VITEST_MAX_WORKERS` set by hand wins, and so does `--maxWorkers` or `--no-file-parallelism` in the command, and CI keeps Vitest's default. Never raise a timeout for a test that passes alone.

## What each piece is tested with

Decided by the person on 2026-11-24. The database is always real (local D1 in workerd), providers are replaced by their fake adapter ([ADR-0029](../adr/0029-testing-strategy.md)), and the API client by `fakeApi`, an injected `fetch`.

| Piece | Tested alone with | What is replaced |
|---|---|---|
| `.logic.ts` | a direct call; it receives its dependencies as arguments (`provider`, `limits`, `env`) | the provider, by any object with its shape (`google-start.logic.test.ts`) |
| `.repo.ts` | an integration test against local D1 | nothing: it is the piece that talks to the database |
| `.route.ts` | `app.request(...)` with a test `env`, or `exports.default.fetch` | what lies below, through the registry of fakes |
| use-case `.hook.ts` (`app/use-cases`) | `renderHook` with `hookWrapper` | the API, by `fakeApi` |
| page `.hook.ts` (`app/web`) | `renderHook`, with no DOM or router: navigation is a callback | the API, by `fakeApi`; its use-case hooks run for real |
| `.page.tsx` | `renderApp`, the whole app | the API, by `fakeApi` |

- `vi.mock` of a `.repo.ts` only for what cannot be reproduced for real, such as a race or a unique index hit; since all access to a table is in one file, that mock is the clean seam.
- Logic imports its repos, it does not receive them: isolating logic from the database goes through local D1 or `vi.mock` of the repo, not fake repos passed as arguments. On purpose, so that the code carries no dependency injection everywhere.
