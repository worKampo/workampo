---
status: superseded by ADR-0093
date: 2026-12-04
related: [15, 16, 21, 22, 30, 31, 32, 34, 43, 58]
---

# ADR-0080: Agent harness: three typed subagents, repo skills and the acceptance hook for all

## Context

Real use in worKampo sessions: 271 subagent launches between 2026-11-09 and 2026-12-04 (ticket 260).

- No launch used an adapter of `.claude/agents/`: roles ran as `general-purpose` with a `Role: …` brief. So the hook that protects `e2e/acceptance/`, declared only in the implementer's frontmatter, never ran, and no adapter's `model:` applied: a `general-purpose` subagent inherits the orchestrator's model.
- The full role cast of [ADR-0021](0021-orchestrator-and-subagents.md) was used only from 2026-11-25 to 2026-11-28. Since 2026-12-01 only the spec and security reviewers ran, in PR rounds; the orchestrator implements itself. The researcher ran 2 times, the writer 3; 125 launches were ad hoc (searches, reviews, codemods).
- A subagent starts with no context and rereads what the orchestrator already has.
- [ADR-0016](../0016-procedure-harness.md) planned a Claude skill per procedure; none existed.
- Claude Code (documentation checked for version 2.1.289): a `PreToolUse` hook's input carries `agent_type` when it fires inside a subagent or a session started with `--agent`, and not in a plain main session; hooks of the project settings also run inside subagents. Project settings `enabledPlugins`, `skillOverrides` (per skill name; not plugin skills) and `claudeMdExcludes` (globs on absolute paths) turn off what comes from the user's `~/.claude/`.

## Decision

Approved by the person on 2026-12-04 (ticket 260).

1. **Criterion**: the orchestrator does the work of each step itself, with a skill. It launches a subagent only for (a) an information barrier, (b) work that would load its context heavily (broad searches, walking the app in a browser, large logs), (c) `[P]` tasks in parallel, or (d) mechanical work for a cheaper model.
2. **Three subagents**, always launched with their type (`subagent_type`), never as `general-purpose` with a role brief:
   - `test-designer`: tests before code, without seeing the implementation ([ADR-0030](0030-test-designer.md)).
   - `reviewer`: joins the spec reviewer, the security reviewer ([ADR-0032](0032-security-reviewer.md)) and the review of the interface ([ADR-0031](0031-ui-ux-designer.md)). Gets spec and diff, never the reasoning. One launch per pass (`spec`, `security`, `ui`), in parallel; the security pass always at `max`.
   - `implementer`: `[P]` tasks of a wave, or when the orchestrator chooses to delegate.
   - Searches use the tool's own agents (`Explore`) at `fast`; the researcher role is gone.
3. **Skills** in `.claude/skills/`, thin adapters of neutral documents in `docs/procedures/` ([ADR-0015](../0015-agent-context-multi-tool.md), [ADR-0016](../0016-procedure-harness.md)): `slice-prd`, `plan-tasks`, `design-ui`, `threat-model`, `verify-package`, `document`, `refine-ticket`, `pr-review-loop`. The role documents that become a procedure leave `docs/agents/` for `docs/procedures/`; `docs/agents/` keeps the orchestrator, routing and the three subagents.
4. **Acceptance hook at project level** in `.claude/settings.json`: it blocks writing to `e2e/acceptance/` unless `agent_type` is `test-designer`, the orchestrator included. The CI order check and `/reopen-acceptance` stay the hard barrier ([ADR-0030](0030-test-designer.md)): the hook covers the file tools, not a shell command that writes a file.
5. **Everything inside the repo**: subagents, skills, hooks and settings live in `.claude/`, their documents in `docs/`; nothing in `~/.claude/` or any other folder outside the repo. The versioned `.claude/settings.json` holds only what is the same for anyone: the hooks and `claudeMdExcludes`, which turns off the user's global `CLAUDE.md` and rules by glob. What each machine has (the user's plugins in `enabledPlugins`, the user's skills in `skillOverrides`, personal absolute paths) goes in the git-ignored `.claude/settings.local.json`: a machine's inventory does not belong in a public repo ([ADR-0043](0043-public-repo.md)) and would go stale with every new plugin or skill (the person, 2026-12-04).
6. **CI**: every adapter of `.claude/agents/` and `.claude/skills/` must name a document in `docs/` that exists (`scripts/agents/check-paths/check-paths.mjs`).

Levels per subagent: [routing](../../agents/routing.md). The orchestrator works at `max`.

## Consequences

- The adapters' tools, model, effort and the project hook now apply; a `general-purpose` launch with a role brief is a process error.
- Less repeated context: most steps run in the orchestrator's own session.
- On a new machine nothing of the user's is turned off until its `.claude/settings.local.json` lists it; a plugin or skill added later loads until it is listed. Plugins synced from the person's Claude account cannot be turned off from the settings.
- The `**/.claude/rules/**` exclusion would also hide a future `.claude/rules/` of the repo: change the glob before adding one.
- Without subagent support, nobody but the person can write `e2e/acceptance/` through the file tools.

## Updates

- 2026-12-04 (the person, ticket 262): the sessions of the harness start inside the repo: the coordinator in the main folder on `master`, each ticket in the `ticket` folder; what exists only in one tool goes in its adapter, and process rules live in the repo, not in a session's memory ([ADR-0081](0081-coordinator-and-ticket-folder.md)).
