# AGENTS.md

Context for any coding agent working in this repo. People start with [`README.md`](README.md).

## 1. Start here

1. Which session you are: the coordinator (main folder, `master`, reads, refines, reviews; never implements) or a ticket's orchestrator (the `ticket` folder, one ticket per clean context): [sessions and folders](docs/process/cycle.md#sessions-and-folders).
2. If `.work/PROGRESS.md` exists on the branch, or the branch's open PR has a "Progress" comment, read it first and continue from its "Next" line. Reading order and format: [docs/procedures/progress.md](docs/procedures/progress.md).
3. Then the issue of the ticket (`Ticket #N`), then `.work/tasks.md` and `.work/plan.md` if they exist.
4. Read what `pnpm work start` or `pnpm work resume` prints under "Read:": line ranges chosen by the ticket's size and `area:` labels, among them the "General" section of [docs/learnings.md](docs/learnings.md) and the section of every domain the ticket touches. Not those files whole.
5. Read any long file by line range or with `grep`, never whole. Query GitHub through `pnpm work`, or with `gh ... --json <fields> --jq <filter>`.

## 2. This repo's rules win

Rules from the machine's other projects do not apply here. Work items are GitHub issues of `worKampo/workampo` only; no other tracker, no other references in commits. One GitHub identity: the agents' GitHub App (section 6).

## 3. Project

worKampo: a multi-tenant SaaS base on Cloudflare (Workers, D1, KV). Profile with accounts, environments, services and where secrets live: [project.yaml](project.yaml). Vision and roadmap: [docs/product/vision.md](docs/product/vision.md).

| Path                               | What                                                                                                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/`                        | The API Worker: mounts the modules' routes, `/health` and the cron                                                                                                                                                |
| `apps/web/`                        | The SPA (Vite, React, TanStack Router), served by the API Worker: mounts the modules                                                                                                                              |
| `modules/_core/`                   | The core module ([ADR-0079](docs/adr/0079-modules.md)): its code in `src/` by where it runs (`domain/`, `i18n/`, `server/use-cases/`, `server/db/`, `app/use-cases/`, `app/web/`) and its living specs in `docs/` |
| `modules/_core/src/app/use-cases/` | What the apps share except the views: API client, hooks, form schemas                                                                                                                                             |
| `packages/db/`                     | Migrations, seeds and backfills of each database; the schema is each module's `src/server/db/`                                                                                                                    |
| `modules/_core/src/domain/`        | Pure core: business rules, no I/O, no frameworks                                                                                                                                                                  |
| `packages/i18n/`                   | The languages and language resolution; the texts are each module's `src/i18n/`                                                                                                                                    |
| `packages/ui/`                     | Design system: tokens, styles and components by family                                                                                                                                                            |
| `scripts/github/`                  | Repo setup and the App token                                                                                                                                                                                      |
| `scripts/project/`                 | `project.yaml` validation                                                                                                                                                                                         |
| `docs/`                            | What goes where: [docs/README.md](docs/README.md)                                                                                                                                                                 |

## 4. Commands

| Command                                         | What                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                                  | Install; also installs the git hooks                                                                                                                                                                                                                                                                                                                                    |
| `pnpm check`                                    | Typecheck, lint, tests, architecture rules, unused code, `project.yaml`, the paths named by this file, and the links of the markdown files and the ADR headers. Green, it prints one line per step; a failing step prints its whole output. The only definition of done of a task or a wave; a ticket's is the [Definition of Done](docs/process/definition-of-done.md) |
| `pnpm --filter @workampo/api dev`               | API locally with `wrangler dev`                                                                                                                                                                                                                                                                                                                                         |
| `pnpm work`                                     | Ticket cycle: `status`, `inbox`, `resume`, `start`, `pr`, `review`, `close`; GitHub writes: `issue create`, `issue comment`, `issue edit`, `board move`, `block`, `sub-issue`; numbers as `15` or `#15` ([work](docs/procedures/work.md))                                                                                                                               |
| `pnpm work sync`                                | Fast-forward the main folder's `master` to `origin/master` (also done by `pnpm work close`); never merges or discards ([work](docs/procedures/work.md#close-and-sync))                                                                                                                                                                                                  |
| `pnpm work verify <n>`                          | The person's local check in the `ticket` folder, on the pushed commit: `--fresh-data` or `--keep-data` required, app on port 8787; `--live` adds Vite HMR, `--pull` updates a running check ([work](docs/procedures/work.md#verify))                                                                                                                                    |
| `pnpm work run`                                 | The same local check on the folder it is launched from, with no ticket (the `ticket` folder at any commit, or the main folder's `master`), uncommitted changes included: `--fresh-data` or `--keep-data` required, `--live` optional ([work](docs/procedures/work.md#run))                                                                                              |
| `pnpm work review <pr>`                         | Step 8: waits for CodeRabbit and CodeQL (`--wait`), lists the reviewers' unanswered threads and the round; `--reply <id> --commit <sha>` answers a thread only with a pushed commit ([work](docs/procedures/work.md#review))                                                                                                                                            |
| `pnpm plan:check`, `plan:sync`                  | Validate `.work/tasks.md`; write it as the issue checklist ([planning](docs/procedures/planning.md))                                                                                                                                                                                                                                                                    |
| `pnpm specs:ids`, `test:new`                    | Assign `@id`s to examples; scaffold an integration test ([living specs](docs/procedures/living-specs.md), [testing](docs/procedures/testing.md))                                                                                                                                                                                                                        |
| `pnpm debt`                                     | List `paid-plan(...)` marks                                                                                                                                                                                                                                                                                                                                             |
| `pnpm prototype`                                | Serve the `prototype` folder (logical name in `project.yaml`) on port 8770                                                                                                                                                                                                                                                                                              |
| `pnpm check:pr`                                 | Traceability checks of a PR; CI runs it on every PR ([traceability](docs/procedures/traceability.md#ci-checks))                                                                                                                                                                                                                                                         |
| `pnpm e2e`                                      | Playwright suites of the apps against a local `wrangler dev` ([testing](docs/procedures/testing.md#acceptance-scenarios))                                                                                                                                                                                                                                               |
| `pnpm db:seed`, `db:backfill`                   | Local seed; batched backfills ([seeds](docs/procedures/seeds.md), [backfills](docs/procedures/backfills.md))                                                                                                                                                                                                                                                            |
| `pnpm db:lint-migrations`, `db:backward-compat` | Migration headers and contractions (in `pnpm check`); the base's D1 tests against new migrations (in `check:ci`) ([migrations](docs/procedures/db-migrations.md))                                                                                                                                                                                                       |

Pre-commit runs gitleaks and `pnpm check`. Never skip it, except the documented `it.fails` first wave ([docs/process/cycle.md](docs/process/cycle.md)).

## 5. How work flows

- Ticket lifecycle, the person's three moments and the mandatory stops: [docs/process/cycle.md](docs/process/cycle.md). Branches and merges: [docs/process/branching.md](docs/process/branching.md).
- The orchestrator (the main session) follows [docs/agents/orchestrator.md](docs/agents/orchestrator.md): it does each step itself with the procedures of `docs/procedures/` and launches a subagent only [when the work needs it](docs/agents/orchestrator.md#when-to-launch-a-subagent), always with its type. The three subagents and levels: [docs/agents/](docs/agents/README.md) and [docs/agents/routing.md](docs/agents/routing.md).
- Every new issue, idea or finding gets a milestone: `MVP` or `Post-MVP`; split it when only part of it is essential. Nothing is dropped, only planned after the MVP ([vision](docs/product/vision.md#mvp)).
- Behaviour lives in the living specs of [modules/_core/docs/](modules/_core/docs/README.md); terms in [`docs/glossary.md`](docs/glossary.md).
- Code: [docs/process/code-conventions.md](docs/process/code-conventions.md). Reviews: [`docs/process/review.md`](docs/process/review.md).
- Every decision and its why: [docs/adr/README.md](docs/adr/README.md). `D53` in older text means ADR-0053. Read the relevant ADR before changing anything; a new decision is a new ADR, only with the person's approval.
- Traceability formats (branch names, trailers, PR body): [docs/procedures/traceability.md](docs/procedures/traceability.md). Tools: [refinement](docs/procedures/refinement.md) (Backlog to Ready), [work](docs/procedures/work.md), [planning](docs/procedures/planning.md), [living specs](docs/procedures/living-specs.md), [testing](docs/procedures/testing.md); critical zones that force `size:L`: [critical-paths](docs/procedures/critical-paths.md).

## 6. GitHub identity

- Agents act on GitHub only as the App `workampo-agents` (`github.agentsApp` in `project.yaml`; commits use `github.commitEmail`): `GH_TOKEN=$(node scripts/github/app-token.mjs) gh …`. `pnpm work` gets that token itself when `GH_TOKEN` is missing, and stops if it cannot: it never falls back to `origin` nor to the person's `gh`. Push with the token in an HTTP header passed through the environment, never in the URL nor in `-c` (the process list shows arguments): `T=$(node scripts/github/app-token.mjs) && [ -n "$T" ] && GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.https://github.com/.extraheader GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$T" | base64 | tr -d '\n')" git push https://github.com/worKampo/workampo.git <branch>` (`pnpm work` does the same).
- Creating, editing and commenting issues, moving cards, "blocked by" and sub-issues go only through `pnpm work` (`issue`, `board move`, `block`, `sub-issue`), which checks the text before writing ([work](docs/procedures/work.md#github-writes)); `.claude/settings.json` denies those writes with `gh`. Reads with `gh` stay allowed.
- Never the person's `gh` login or SSH key. Never read `~/.workampo/` (the App key; denied in `.claude/settings.json`).
- Agents cannot merge, approve, push to `master`, force push, approve deployments or write `/reopen-acceptance`: the rulesets require the person ([ADR-0041](docs/adr/0041-agent-boundaries.md)).
- Agents do not open PRs: the person does, with the command `pnpm work pr` prints, since CodeRabbit skips PRs opened by a bot.
- Commit author is the project's noreply address, set by git per folder; never change git identity.

## 7. Language

Code, identifiers, comments, commits, PR titles, tests, this file, agents, procedures and ADRs in English. Conversation with the person, process docs and living specs may be in Spanish ([ADR-0036](docs/adr/0036-language-and-glossary.md)). Console commands for the person: the `cd` to the folder in its own block, the commands in a separate one.

## 8. No entra (public repo)

The repo is public ([ADR-0043](docs/adr/0043-public-repo.md)). None of this enters code, `docs/`, issues, PRs or commit messages:

| Does not enter                                                                                                                                  | Where it goes                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Secrets, tokens, keys, `.dev.vars`                                                                                                              | Cloudflare secrets and GitHub Environment secrets                                    |
| Personal data of customers or users, real emails, names of people                                                                               | Sentry and the database; people by role                                              |
| Business strategy: unpublished prices, margins, real or potential customers, business metrics, commercial agreements, unannounced product plans | Private repo `worKampo/business` (agents have no access)                             |
| Vertical product code with its own competitive value                                                                                            | Activates the trigger in [`docs/process/review.md`](docs/process/review.md#no-entra) |
| Unpatched vulnerabilities, exploitable incident details                                                                                         | Private vulnerability reporting and private advisories                               |
| Exact anti-abuse thresholds                                                                                                                     | Environment variables                                                                |
| Source maps of the web                                                                                                                          | Sentry only                                                                          |

Emails allowed: the project's noreply and the test domains listed in [review](docs/process/review.md#no-entra). Before writing anything to the repo, an issue or a PR, check it against this list. If the person asks to include something on it, that is a mandatory stop: say why and where it goes instead.
