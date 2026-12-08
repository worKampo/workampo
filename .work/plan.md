Ticket #295 · Branch: feature/295-archivos-cortos-tambien-en-scripts-200

## Seams and sharing

No provider, domain rule, text or shared client code: the ticket only moves code inside `scripts/`. The seams are the entry paths other tools call, and they do not move:

- Workflows (the agents' App cannot edit `.github/workflows/`): `scripts/deploy/deploy.mjs`, `scripts/observation/observation-check.mjs`, `pnpm check:pr`. The comment in `deploy.yml` names `NOTHING_DEPLOYED` in `observation-check.mjs`, so that constant stays there.
- `package.json`: `scripts/checks/quiet-check.mjs`, `scripts/checks/knip.mjs`, `scripts/checks/pr.mjs`, `scripts/docs/check-docs.mjs`, `scripts/deploy/deploy.mjs`; `lefthook.yml`: `scripts/git/commit-msg.mjs`. Same paths, same names.
- `pnpm work` reaches `review` and `verify` through `scripts/work/work.mjs` and `work-args.mjs` only, so those two move into folders of their own like the other commands (`pr/`, `start/`).

Rules for every split:

- Parts by what they do, each named for it; bodies moved unchanged (`git diff -M --color-moved` shows moved lines plus imports).
- No re-export files: each importer imports from the file that defines the name (code-conventions, "no barrel files").
- A folder holds at most 8 code files: `scripts/work/` has 8 today, so no new file at its root; parts of a file that stays at a full root go in a folder beside it.
- A file moved one level deeper fixes its `import.meta.url` paths (`ROOT`, `project.yaml`, `node_modules/…`, `app-token.mjs`).
- Tests keep what they check: they move beside their file, and only their import lines change, plus a path literal that names the moved file itself (the exemption test of `check-docs.test.mjs`).
- Docs that link a moved file are updated in the same commit, since `pnpm check` checks the links: `docs/procedures/work.md` (verify, review, check-docs), `docs/process/cycle.md` (review), `docs/procedures/traceability.md` (`scripts/checks/pr.mjs` stays), `docs/process/review.md` (the migration guard's new path).

Target layout (parts may be renamed by the implementer if a better name says what the part does; the folders and entry paths are fixed):

| File today (lines)                                            | After                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `work/github-cli.mjs` (231)                                   | stays with comments, progress, issues and `gh` reads; `work/github/identity.mjs` (identity check, App token, `boardFix`) and `work/github/push.mjs` (`pushEnv`, `gitWithToken`, `remoteOf`, `fetchRef`, `push`, moved together)                                                                                                                                                                                                        |
| `work/board.mjs` (303)                                        | stays with the board's tickets (`collect`, `buildTicket`, status lines); `work/board/ticket-fields.mjs` (progress and labels: `parseProgress`, `nextStep`, `isSet`, `taskCounts`, `sizeOf`, `hasLabel`) and `work/board/move-card.mjs` (`boardIo`, `moveCard`)                                                                                                                                                                         |
| `work/review.mjs` (423)                                       | `work/review/review.mjs` (args, help, the command) with `wait.mjs` (check runs, review asked, ticket size), `threads.mjs` (reviewers list, threads, CodeQL alerts), `findings.mjs` (review body items), `report.mjs`, `reply.mjs`; `review.test.mjs` beside it                                                                                                                                                                         |
| `work/verify.mjs` (405)                                       | `work/verify/verify.mjs` (args, help, `verify`, `run`) with `serve.mjs` (serving, `withoutCredentials`, open and stop hints), `folder-checks.mjs` (folder, unchanged, pushed, pull, running check), `migrations.mjs` (unknown and applied migrations), `verification-list.mjs`; `verify.test.mjs` beside it                                                                                                                            |
| `work/pr/pr.mjs` (220)                                        | stays with the command; `work/pr/pr-text.mjs` (trailers, title, labels, body, progress comment)                                                                                                                                                                                                                                                                                                                                        |
| `work/start/start.mjs` (214)                                  | stays with the command; `work/start/refinement-check.mjs` (master fetch, commits since, refinement check)                                                                                                                                                                                                                                                                                                                              |
| `work/work-test-support.mjs` (370)                            | stays with git and call helpers; `work/test-support/fixtures.mjs` (config, issues, PRs, board, ticket 15), `work/test-support/reading.mjs` (reading files), `work/test-support/fake-io.mjs` (fake io, token, identity, board API, write calls)                                                                                                                                                                                         |
| `observation/observation-check.mjs` (403)                     | stays with `main`, its constants and `NOTHING_DEPLOYED`; `deploys.mjs` (pending deploys, GitHub reads, descent), `tickets.mjs` (marker, authors, ticket action, verdict), `signals.mjs` (Sentry, uptime, health signals, judge, comment), `sources.mjs` (`fetchJson` with `redirect: 'error'`, Sentry, UptimeRobot, health reads)                                                                                                      |
| `docs/check-docs.mjs` (350)                                   | stays with the rule list, `check`, the repo readers and `main`; `links.mjs` (parse, slugs, anchors, broken links, wikilinks), `adr-header.mjs`, `local-paths.mjs` (machine paths and local names; the exemption names this file)                                                                                                                                                                                                       |
| `deploy/deploy.mjs` (290)                                     | stays with args, `deploy`, the GitHub output and `main`; `stale.mjs` (master tip, ancestry, stale reason, deployed SHA, Workers changed), `wrangler-config.mjs` (`stripJsonComments`, D1 databases, minimum client version), `worker.mjs` (deploy one Worker, source maps upload and removal, message), `run.mjs` (binaries and `run`)                                                                                                 |
| `checks/context.mjs` (226) and the 17 code files of `checks/` | root keeps the entries `pr.mjs`, `quiet-check.mjs`, `knip.mjs`; `checks/context/` (`context.mjs`, `git-output.mjs` with the log, name-status and added-lines parsers, `test-support.mjs`); `checks/commits/` (branch, commits, author, acceptance-order); `checks/pull-request/` (pr-body, size, temporaries, examples); `checks/content/` (emails, paid-plan, duplication); `checks/migrations/` (migrations). Tests beside each file |

Last, the rule: `fileLengthErrors` covers `scripts/` with the same `isCode` filter; `TOO_BIG_UNTIL_LATER` and its use go; the rule's test flips the `scripts/` case.

## Data model

None.

## API contracts

None. The command lines of `pnpm work`, `deploy.mjs`, `observation-check.mjs` and the checks do not change.

## Migrations

None. `scripts/checks/migrations.mjs` moves to `scripts/checks/migrations/migrations.mjs` with no change to what it checks.

## Flags

None.

## Analytics events

None.

## Risks

- A control lost in a move (deploy's stale and version checks, source maps, the token in pushes, redirects to Sentry and UptimeRobot, credential blanking in `verify`, the migration check in `check:pr`, the local-paths guard): the Security section of the issue; the existing tests stay unchanged and the security pass reads the diff with moved-line detection.
- A wrong relative path after moving one level deeper: every moved entry is run once (`node <entry> --help` or its test) and `pnpm check` runs the whole test suite.
- `check:pr` runs only in CI: the PR's own `check-pr` job runs the moved version and must list 12 `PASS` lines.
- `deploy.mjs` cannot run before the merge (learnings, General): its tests are the proof; the first staging deploy after the merge is watched.
- Parallel tasks in one folder: tasks of a wave touch disjoint paths; `pnpm check` runs once per wave.
