Ticket #262 · Branch: feature/262-sesion-coordinadora-en-el-repo-carpeta

Decision: draft ADR-0081 (coordinator, one clean context per ticket, the `ticket` folder, logical folder names, tool-specific rules in the adapters). This plan is how the code and docs follow it.

## Seams and sharing

No provider, no domain rule, no i18n text, nothing in `modules/`. Everything is repo tooling in `scripts/` plus docs.

- New `scripts/workspace/workspace.mjs`: the one place that turns a logical name into a folder. Used by `scripts/work/` (start, resume, verify, close, sync), `scripts/workspace/serve.mjs` and `scripts/docs/check-docs.mjs`.
- `fetchRef` and `remoteOf` move from `scripts/work/start/start.mjs` to `scripts/work/github-cli.mjs`, shared by start and sync.
- Every git command on another folder uses `git -C <dir> …`, so the fakes of `scripts/work/work-test-support.mjs` key on it.

### `scripts/workspace/workspace.mjs`

```js
export const WORKSPACE_NAMES = ['ticket', 'prototype', 'reference']
export const LOCAL_FILE = 'workspace.local.yaml'          // git-ignored, in the main folder
export const workspaceSchema                               // zod, strict: each name → relative path
export function mainFolder(io)                             // dirname of `git rev-parse --path-format=absolute --git-common-dir`
export function workspaceFolders({ config, io })           // { ticket, prototype, reference } absolute
export function workspaceFolder(name, { config, io })      // one of them; unknown name throws
```

- `project.yaml` `workspace:` holds the default of every name, a relative path from the main folder: `ticket: ../workampo-wip`, `prototype: ../prototype`, `reference: ../reference`.
- `workspace.local.yaml` in the main folder (read with `io.exists`/`io.readFile`) may set any subset under the same `workspace:` key; it wins per name. An unknown name, a non-string or an absolute path (drive letter, leading `/` or `\`, `~`) in either file is an error that names the file.
- The main folder, not the current one: in the `ticket` folder (a linked worktree) the ignored local file exists only in the main folder.

### `pnpm work start <n>`

- Never switches the main folder. Refuses when the main folder (`git -C <main> branch --show-current`) is on the ticket branch: "switch the main folder to master first".
- Branch: new → `git branch --no-track <branch> <origin/master sha>` after the refinement check; only on origin → fetch it, `git branch --no-track <branch> origin/<branch>`; local → as is.
- `ticket` folder missing → `git worktree prune`, `git worktree add <dir> <branch>`. Present on another branch → refuses with uncommitted changes there (`git -C <dir> status --porcelain`), else `git -C <dir> switch <branch>`. Already on it → nothing.
- `pnpm install --config.confirm-modules-purge=false` in `<dir>` (another branch can need another `node_modules`; pnpm links break after a move).
- `.work/PROGRESS.md` written in `<dir>`, `git -C <dir> add`/`commit`, push as before. Logs the folder the ticket's session opens in.

### `pnpm work resume [n]`

Same "put the `ticket` folder on the branch" step as start (shared function), instead of `git switch` in the current folder; the uncommitted-changes refusal is about the `ticket` folder.

### `pnpm work verify <n>`

- Runs in the `ticket` folder; never creates it, never switches or resets it (no `worktree add`, `checkout`, `clean`, `switch`).
- Refuses, before touching anything: folder missing ("pnpm work start <n>"); folder on another branch; uncommitted changes there; branch not pushed (`origin/<branch>` missing after `git fetch origin <branch>`); `HEAD` ≠ `origin/<branch>` (push or pull first).
- Database in `<dir>/apps/api/.wrangler/verify`, git-ignored, so `git switch` keeps it: `--keep-data` works across tickets (the existing unknown-migrations refusal stays).
- The `.ticket` mark adds `commit` (HEAD of the full run). `--pull` keeps its checks (running ticket, same branch), adds the folder checks above, and warns when the lockfile or migrations changed between that commit and `HEAD`; nothing to check out, since the servers already run the folder.

### `pnpm work close <n>` and `pnpm work sync`

- New `scripts/work/sync/sync.mjs` `syncMaster(io, { args, config })`: in the main folder, only when it is on `master` and clean, fetches `master` (App token over HTTPS if `GH_TOKEN`, else `origin`) and runs `git -C <main> merge --ff-only origin/master` after `git -C <main> merge-base --is-ancestor HEAD origin/master`. Otherwise it changes nothing and says why. `--dry-run` prints.
- `close` calls it after closing the issue and moving the card (also when the issue was already closed). `sync` is a new command with no numbers.

### `pnpm work review <pr>`

- CodeRabbit's check run says why it did not review: output title "Review rate limited" (conclusion `neutral`) is the plan limit; "Review skipped: …" (conclusion `skipped`) another cause. Also the existing summary-comment lines.
- The size comes from the ticket of the PR's head branch (`gh api …/pulls/<pr> --jq .head.ref`, then the issue's `size:` label); unknown counts as L.
- Limited + S or M: no CodeRabbit review needed: CI green, no open CodeQL alerts and a clean `spec` pass are enough. Limited + L or unknown: wait for CodeRabbit, ask again with `@coderabbitai review` once the limit resets. Skipped (not limited): the existing message.

### `pnpm prototype` and `.claude/launch.json`

- New `scripts/workspace/serve.mjs`: a static server on `127.0.0.1` for `--folder <logical name>` or `--dir <repo path>`, `--port <n>`. `GET`/`HEAD` only; a request path resolves inside the root or gets 404 (no `..`, no encoded escape, no symlink out); directories serve their `index.html`; no listing.
- `package.json` `prototype`: `node scripts/workspace/serve.mjs --folder prototype --port 8770`.
- `.claude/launch.json` (repo): `docs` (serve.mjs `--dir docs`, 8765) and `prototype` (`pnpm prototype`, 8770).

### `scripts/docs/check-docs.mjs`: local paths

- New rule `localPaths`, over every tracked text file (NUL byte = binary, skipped), not only markdown, raw text (code included). Fails on: an absolute machine path (drive letter `X:\`/`X:/`, `/Users/<name>`, `/home/<name>`); a workspace default path from `project.yaml` (either slash); a default folder name that differs from its logical name (`workampo-wip` for `ticket`); the former verify folder name.
- Exempt: `project.yaml` (it defines the defaults), the check's own source (it names the former folder), `.work/`.
- Today's hits rewritten with the logical names: ADR-0043, ADR-0020 and ADR-0052 (dated Updates), the reuse note, `AGENTS.md`, `docs/procedures/work.md`, the fixtures of `refinement-age.test.mjs` and `github-cli.test.mjs`.

### Docs

- `docs/adr/0081-coordinator-and-ticket-folder.md` (proposed until the person approves in the PR), index row; Updates lines in ADR-0021, ADR-0080 (and ADR-0043, 0020, 0052 for the folder names).
- `docs/process/cycle.md`: sessions and folders (coordinator, one context per ticket, `ticket` folder, coordinator review before the PR), the CodeRabbit plan-limit rule, no Auto-fix line (the app does not watch the PR).
- `docs/agents/orchestrator.md`: the coordinator and the ticket orchestrator; `AGENTS.md` "Start here" links it; commands table (`sync`, `prototype`, verify's folder).
- `docs/procedures/work.md`: start, verify, close, sync, the `ticket` folder, the local file format, and the one-time move of the old verify folder after this merge.
- Process rules of the coordinator's memory (point 8): where each belongs (list from the coordinator session).
- `docs/learnings.md`: the CodeQL learning of ticket 263.
- `CLAUDE.md` "Claude Code only": opening the ticket as a child session of the coordinator; no Auto-fix, no watching the PR with the person's `gh`.

## Data model

None.

## API contracts

None (CLI only, above).

## Migrations

None. One-time manual step on the person's machine after the merge, documented in `docs/procedures/work.md`: from the main folder, `git worktree move <old verify folder> <ticket folder>`, then `pnpm install --force` in the new folder.

## Flags

None.

## Analytics events

None.

## Risks

- A `git worktree add` of a branch checked out elsewhere fails: start refuses first with a clear message (main folder on the branch).
- `verify` runs the branch's code in the folder the orchestrator edits: it refuses uncommitted or unpushed state, so the person checks exactly the pushed commit.
- `sync`/`close` touching the main folder: only fast-forward, only on a clean `master`; never merge, reset or stash.
- The static server exposes local files: bound to `127.0.0.1`, contained to its root, `GET`/`HEAD` only.
- The local-path check could flag legitimate text (URLs such as `https://`): the drive-letter pattern needs a non-letter before it; tests cover URLs.
