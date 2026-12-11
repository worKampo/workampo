---
status: accepted
date: 2026-12-04
related: [21, 22, 41, 80, 81]
---

# ADR-0082: Less context per ticket: delegated Build, a session per phase, the orchestrator's level by size and `pnpm work` always as the App

## Context

Ticket 262 (size L) was measured from its transcript on 2026-12-04: the main session reread 55 M tokens of context over 254 turns, against 7.9 M for its four subagents. Its context grew from 80k to 340k tokens, compacted itself and grew again. The cost is the context reread every turn: each token that enters early is paid once per remaining turn. The main session implemented everything itself at `max`; the `implementer` got nothing. Separately, `pnpm work` without `GH_TOKEN` fell back to `origin` over SSH with the person's key, and a command the person had to run was left in a tool's output.

## Decision

Decided by the person on 2026-12-04 (ticket 268):

1. **Delegated Build** in M and L: the `implementer` does every task of `.work/tasks.md`, one subagent per task. The orchestrator launches, checks and commits, but does not edit code. In S it may implement itself. This replaces, for M and L, the orchestrator's implementing of ADR-0021 and ADR-0080.
2. **A session per phase** in M and L: two fixed cuts, with the tasks approved and with the PR prepared. Each phase resumes in a new session with `pnpm work resume` from `.work/PROGRESS.md` or the "Progress" comment. It is a fixed step, not an automatic compaction.
3. **The orchestrator's level by size**: `standard` for an S ticket that touches no critical path, `max` for M, L and critical paths. A `standard` session that raises the ticket to M or L, or finds a critical path, updates its progress and stops; the work resumes in a new session at `max`. The product and delivery sessions work at `max`. The rule lives in `docs/agents/routing.md`; each tool's adapter says how it is applied. This replaces the orchestrator's fixed `max` of ADR-0022.
4. **`pnpm work` always as the App**, also when the person launches it: without `GH_TOKEN` it gets the token from `scripts/github/app-token.mjs` and stops if it cannot, never falling back to `origin` nor to the person's `gh`. The person's only steps on a PR are opening it and commenting `@coderabbitai review`; the session runs every `pnpm work` command and copies each command the person must run into its final message.
5. **Short reading and outputs**: `pnpm work start` and `resume` print the line ranges to read by size and domains; `pnpm check` prints one line per green step and the whole output only of a failing one.

## Consequences

- The main session stays small: it holds the plan, the briefs and the returns, not the code.
- An S ticket costs less; a ticket raised to M or L, or that reaches a critical path, moves to a `max` session.
- The measurement in issue 268's "Done when" checks the effect on the first M or L ticket after the merge.
