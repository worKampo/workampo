---
status: superseded by ADR-0093
date: 2026-12-04
related: [20, 21, 41, 43, 45, 80]
---

# ADR-0081: Coordinator session, one clean context per ticket, the ticket folder and logical folder names

## Context

Debated with the person on 2026-12-04, after the review of the agent harness (ticket 260); ticket 262.

- The session that talks with the person, researches and refines (the coordinator) and the session of a ticket shared the repo folder: the coordinator read the ticket's branch instead of `master`, and a `git checkout` of its own could switch the branch under a ticket in progress.
- A session that does not start inside the repo loads none of its agents, skills, hooks or settings ([ADR-0080](0080-agent-harness.md), seen in ticket 260).
- Scripts and documents named folders outside the repo by their path: the local check folder of `pnpm work verify`, the design prototype ([ADR-0031](0031-ui-ux-designer.md)), the previous project's code, and absolute local paths in a public repo ([ADR-0043](../0043-public-repo.md)).
- No script brought the main folder's `master` up to date: it stayed on the branch of the last ticket.
- Some process rules lived only in the coordinator's memory, outside the repo, so another agent or another machine would not follow them.

## Decision

Approved by the person on 2026-12-04 in PR #267 (ticket 262). Completes [ADR-0021](0021-orchestrator-and-subagents.md) (who talks to the person) and [ADR-0080](0080-agent-harness.md) (the harness lives in the repo).

1. **Two roles talk with the person**:
   - The **coordinator**: conversation, research, debate, refinement, creating tickets, and the review before the PR of the tickets that touch process, ADRs, `AGENTS.md` or `docs/`, or that come out of one of its debates. It never implements.
   - The **ticket orchestrator**: the cycle of one ticket ([ADR-0020](0020-ticket-lifecycle.md)), as in ADR-0021.
2. **One clean context per ticket**: the ticket orchestrator starts with `pnpm work start <n>` and resumes from `.work/PROGRESS.md` or the "Progress" comment and the issue. One ticket at a time per folder.
3. **Folders**:
   - The coordinator works in the repo's main folder, always on `master`, reading only. `pnpm work close` (after the merge) and `pnpm work sync` (on request) fast-forward its `master` to `origin/master`, only when it is clean and on `master`; they never merge, reset or discard.
   - One fixed **ticket folder** (logical name `ticket`), a linked worktree reused by every ticket: `pnpm work start` puts it on the ticket's branch (creating it if missing), the ticket orchestrator works there and `pnpm work verify` runs there without changing its branch. It replaces the separate verify folder, so the disk use stays the same.
   - One folder per ticket, to work tickets in parallel, later, when there is disk for it.
4. **Logical folder names**: `project.yaml` has a `workspace` section with the logical names (`ticket`, `prototype`, `reference`) and their default path, relative to the main folder ([ADR-0045](../0045-project-profile.md)). A git-ignored `workspace.local.yaml` in the main folder overrides them on one machine. Scripts and documents use the logical name, never a path or a local folder name; `pnpm check` fails on absolute machine paths and local folder names in any tracked file.
5. **Tool-specific rules go in the tool's adapter**: what exists only in one tool (in Claude Code, opening the ticket as a child session of the coordinator; the desktop app's PR watching) goes in its adapter (`CLAUDE.md` or a skill), never in `docs/process/`.
6. **Process rules live in the repo**: a rule of how work is done goes into `docs/` or `AGENTS.md`; a session's memory keeps only conversation preferences.

## Updates

- 2026-12-05 (the person, ticket 287): point 1 changes. **One role talks with the person: the coordinator.** In #279 the person got lost between sessions: some changes went to the ticket's session and others to the coordinator, messages crossed, and an M ticket is three sessions in a row. Now the ticket's session works as a subagent of the coordinator: its end-of-turn notice reaches the coordinator, and what it needs from the person (a stop, opening the PR, `/reopen-acceptance`, `verify`) it says and stops; the coordinator asks the person in one line (what and where) and takes the answer back to the session, quoting the person. The person may enter any ticket's session to see what happens and intervene; the session follows what the person says and tells the coordinator in its notice (what changed and the SHA), and the coordinator reviews only that delta. When a stop needs a real conversation (three failed rounds, a long design doubt), the coordinator tells the person to talk in that session, and the person goes back to the coordinator afterwards. The coordinator does not repeat progress notices: it talks to the person when a phase ends, when the person must do or decide something, and when the ticket ends. Subagents still do not talk to the person ([ADR-0021](0021-orchestrator-and-subagents.md)). Details: [sessions and folders](../../process/cycle.md#sessions-and-folders).
- 2026-12-10 (the person, ticket 402): point 1 changes again. **Three named sessions replace the single coordinator.** Since 2026-12-10 the coordinator had worked as two sessions in the main folder. The person: «tu eres la sesion de la estrategia y la otra la de implementacion» and «los tickets los estoy haciendo todos por sesion coordinator, por aqui solo ui, refinamineto y debates». The repo knew only one coordinator that did everything, so a new session reading `cycle.md` acted as the whole coordinator and offered «comienza N» even when it was the strategy one. Now:
  - **Product session** (role Product manager): UI design in the `prototype`, refinement, order of PRDs and tickets, research and debates; it creates and edits issues with `pnpm work`. It does not open ticket sessions nor say «comienza N».
  - **Delivery session** (role Delivery coordinator): opens and follows the coder sessions, carries the stops and the person's moments, names the next ticket after a merge. It does not refine nor reorder; what an issue lacks it asks the product session for, through the person.
  - **Coder session** (role Ticket orchestrator): the cycle of one ticket, unchanged. Documents that explain how it works inside (the steps, the subagents) keep saying «orchestrator» ([ADR-0021](0021-orchestrator-and-subagents.md)).
  - The names are written the same in Spanish and in English, untranslated: «product y delivery», «refierete a ellas por su nombre sesion product y sesion delivery sin traducir asi es un lugar mas donde coinciden», «los papeles Product manager y Delivery coordinator» and «sí, Ticket orchestrator» (for the ticket's session, which the person sees «mas como coder»). «Designer» was rejected (it clashes with the UI/UX designer of [ADR-0031](0031-ui-ux-designer.md) and the `test-designer`), and so was «coder» for the delivery session, which never writes code.
  - **Channel between the two** (the person, 2026-12-10): no messages are copied between sessions. Every agreement of the product session with the person is written first in the issue (body or comment, quoting the person), and the person only tells the delivery session «lee el comentario de #N». The issue is the source of truth.
  - **Review before the PR**: tickets of process that come out of a product-session debate are reviewed by the product session (`git diff master...<branch>`); the other process tickets, by the delivery session, as before.
  - **«comienza N» orders every phase** (the person, 2026-12-10): with T#392 stopped at the end-of-Tasks cut, the delivery session asked «¿Abro la fase Build?» instead of opening it, because its notice arrives as an event and not as a message from the person. The person: «delivery me pide permiso para abrir una nueva sesion […] se pierde tiempo ahi si son sesiones que le tocar abrir automatico» and «sí, añádelo a T#402». «comienza N» orders the whole ticket, all its phases and the review session: the delivery session opens them without asking, and only if the app refuses the start does it offer it to the person with a button.
  - Where it is written: [sessions and folders](../../process/cycle.md#sessions-and-folders), `AGENTS.md` and `CLAUDE.md`. Every other mention of the coordinator in `docs/`, `.claude/` and `scripts/` now names the role that does the thing.

## Consequences

- The coordinator always sees `master`, and no command of its own can switch a ticket's branch.
- Moving or renaming a folder is one line in the local file, not a change to scripts or documents.
- `pnpm work verify` no longer resets a folder of its own: it refuses when the `ticket` folder has uncommitted changes or its commit is not the pushed one, so the person checks exactly what was pushed. The database there survives between tickets, so `--keep-data` works across them.
- The ticket folder is a worktree of the same repository: the per-folder git identity of its parent folder must also cover it ([bootstrap](../../process/bootstrap.md)). The default path keeps it next to the main folder.
- One-time step on each machine with the former verify folder: move it to the `ticket` folder's path with `git worktree move` and reinstall ([work](../../procedures/work.md#the-ticket-folder)).
- Working two tickets at once needs the per-ticket folders of point 3; until then, one ticket at a time.
