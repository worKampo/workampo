# Procedure: writing tests

Strategy and layers: [ADR-0029](../adr/0029-testing-strategy.md).

What gets a test: the business rules, the permissions, the isolation between companies and every bug that is fixed. Not every detail, nor what the types already say. A test may be written before or after its code.

## What deserves a journey

A journey (`*.e2e.ts`) is the slowest test and the one that most often fails for no reason. A new one is only for (the person, 2026-12-30, ticket 693):

- **What someone does from start to end**, across several screens or people: inviting, accepting, changing the accesses, removing a person. One journey for the whole path, not one per example.
- **What only a browser can show**: measures and what fits on a phone, what is over what, the real clipboard, a download, cookies, the security headers.

The rest goes in the fastest test that can see it:

| What is checked | Where |
|---|---|
| A detail of a screen: a text, a notice, what a refusal of the server shows, where the focus goes, a filter, a link and its address | A screen test (`renderApp` with `fakeApi`), beside the screen |
| What the server answers and saves: a status, a code, a limit, an expiry | An integration test (`*.int.test.ts`), beside the use case |
| A rule with no screen nor database | A unit test, beside its file |

Before writing a journey, look for a faster test that already checks the same: if there is one, there is no journey. The example's `@id` helps to find it, but [citing it is optional](living-specs.md). Before removing one, open the test that covers it and add to it whatever it lacks; every example stays covered by at least one test. The journeys of permissions and of one company not seeing another stay, even if a faster test checks them too.

## Where they go

A test lives beside the piece it tests. The journeys in a real browser live in the module they cover, in `modules/<id>/e2e/acceptance/<app>/`: through the pages under `web/`, against the server under `api/`. The apps keep the runners and the suites that cover every module: the isolation suite (`apps/api/e2e/acceptance/isolation.e2e.ts`, over every module's routes) and their system suites (`apps/api/e2e/health.e2e.ts`, `apps/web/e2e/`). What every suite shares (sign-in, codes, cookies) lives in `e2e/support/acceptance-support.ts`. Why: [ADR-0076](../adr/0076-test-placement-after-the-reorganisation.md#updates), [ADR-0097](../adr/0097-modules-code-and-seams.md).

`pnpm e2e` runs, with Playwright, every `*.e2e.ts` of each app's `e2e/` and of every module's `e2e/acceptance/<app>/` and `e2e/<app>/`, as two projects of the app's config (`chromium` and `chromium-modules`), against the API Worker's `wrangler dev` on a migrated and seeded local database, never reusing a server already running: the API's suite on port 8788 (`apps/api/.wrangler/e2e`), the web's on 8789 (`apps/api/.wrangler/e2e-web`) and the backoffice's, against its own Worker, on 8798 (`apps/api/.wrangler/e2e-bo`). The API's e2e task depends on the web's (`turbo.json`), so they never run at once (two `wrangler dev` collide) and a change in either app runs both: the web's scenarios exercise the API, and the API serves the web. CI runs it on every PR for the affected apps (`.github/workflows/e2e.yml`).

**What the CI runs** is decided by `turbo.json`, comparing the PR with `origin/master`:

- A task runs when a file of its `inputs` changes (its package's, by default), or a package it uses.
- A change in one of the `globalDependencies` (the dependencies, the Node version, `e2e/`, what builds the apps or prepares their database, the workflows) runs everything, and a deploy takes every Worker.
- With only `docs/`, `AGENTS.md` or `scripts/go/`, no package is tested (save a page that a test reads, as `docs/design/patterns.md`) and `e2e` ends green without a browser. The tests of `scripts/` always run.
- A test or a build that starts reading a file from outside its package adds it to the `inputs` of its task, or to `globalDependencies` if the journeys use it: otherwise a change of that file does not run it. `scripts/checks/affected.test.mjs` tests these rules.

**In parts**: [`scripts/checks/parts/parts.mjs`](../../scripts/checks/parts/parts.mjs) splits `check` and `e2e` into parts, so that each can have its own machine: how many there are and what each one runs changes there, not in the workflows. The tests are the same ones, and `parts.test.mjs` checks that the parts add up to the whole, with each journey known by its project, file and title: its line number can change between two lists.

- `pnpm check:part plan e2e` says which parts the branch needs; the core and the journeys have none when they are not affected, and the migrations only when the branch adds one.
- `pnpm check:part run web 2/5` runs one, as its machine does: useful to repeat a red one.
- `check` and `e2e` are green only when every part was (`parts.verdict.mjs`): one that failed, was cut or never started leaves them red.
- A check added to `pnpm check:ci` also goes in a part; put in `pnpm check:static`, it already does.

Locally, only the journeys of what the ticket touches; the whole suite is the CI's, with one worker and two retries:

```
pnpm e2e -- --grep "invitar" --pass-with-no-tests
```

`--pass-with-no-tests` lets the suite of an app with none of them pass. The e2e tasks are never cached, only the `build` they depend on.

## How many tests run at once

A local Vitest run uses at most 5 workers: each `vitest.config.ts` calls [`limitLocalTestWorkers()`](../../scripts/lib/local-test-workers/local-test-workers.mjs), so every run has it, also one by hand (note 632). With one worker per core, the tests of `modules/_core` ran out of time, different ones each run. `VITEST_MAX_WORKERS` set by hand wins, and so does `--maxWorkers` or `--no-file-parallelism` in the command, and CI keeps Vitest's default. Never raise a timeout for a test that passes alone.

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
