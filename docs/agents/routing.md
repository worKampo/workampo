# Routing

Level of the product and delivery sessions, the orchestrator, the three subagents and searches. Why: [ADR-0093](../adr/0093-agents-and-harness.md). This is the only file that names models: to change a model, edit the tables below and the `model:` and `effort:` lines of the adapters in `.claude/agents/`.

## Levels

| Level | Model today | Claude Code `model` | Effort | Use |
|---|---|---|---|---|
| fast | Haiku 5.5 | `haiku` | `low` | Read-only searches, run `pnpm check` and summarize |
| standard | Sonnet 5.5 | `sonnet` | `medium` | Well-specified task, normal review |
| max | Opus 5.5 | `opus` | `high` | Design decisions, cross-cutting plans, security, debugging after the 2nd failure |

The three models run with a 1M context window in Claude Code, whose default compaction window for them is 400K tokens (it compacts around 367K). `autoCompactWindow` in `.claude/settings.json` is 300000, 75 % of that window, so it no longer depends on the default, for every session of the repo (the person, 2026-12-15; ticket 502; [cycle](../process/cycle.md#sessions-and-folders)). A model with another window means checking that value again: the key holds for every model.

## Always max

Any task that touches auth/session, isolation between companies, migrations, billing or secrets runs at `max`, whatever the default or the `Level` column says.

## Default level

| Who | Default | Raised to `max` when |
|---|---|---|
| product session and delivery session (main folder's sessions) | max: they converse, research, refine, decide and follow the tickets | — |
| orchestrator (main session) and its skills | By size: `standard` for an S ticket that touches no critical path; `max` for M, L and any critical path ([critical paths](../procedures/critical-paths.md)) | The ticket is raised to M or L, or touches a critical path |
| [test-designer](test-designer.md) | standard | Critical zone ([ADR-0093](../adr/0093-agents-and-harness.md)) |
| [reviewer](reviewer.md), `spec` and `ui` passes | standard | Escalation only |
| [reviewer](reviewer.md), `security` pass | max | — |
| [implementer](implementer.md) | standard | `Level` column says `max` |
| Searches: the tool's own `Explore` agent | fast | Escalation only |

The orchestrator's level is set when its session opens, for the ticket and for each later phase ([cycle](../process/cycle.md#sessions-and-folders)). When a `standard` session raises the ticket to M or L, or finds a critical path, it updates `.work/PROGRESS.md` (or the "Progress" comment once the PR is open), says so in its final message and stops; in the [no-customers mode](../process/cycle.md#no-customers-mode), one session per ticket, the delivery session switches that same session to `max`, its model and its effort (`high`; changing only the model leaves the effort as it was), and tells it to go on (a new session only if it cannot); otherwise the work goes on in a new session at `max` with `pnpm work resume`. How each tool applies it lives in that tool's adapter (Claude Code: `CLAUDE.md`), never in a session's memory ([ADR-0093](../adr/0093-agents-and-harness.md)).

## Per task

- The `Level` column of `.work/tasks.md` overrides the default for a delegated task (except "Always max"). S tickets have no `.work/tasks.md`: default plus "Always max".
- The adapter's `model:` and `effort:` are the default. For another level, pass that model (and effort, when the tool takes it) when launching the subagent.

## Escalation

1. A `failed` or `blocked` result: retry the same brief one level up (fast → standard → max).
2. Still `failed` or `blocked` at `max`: go to the person with stop 5 ([cycle](../process/cycle.md#mandatory-stops)): where it is stuck and what was tried.
3. A `blocked` whose cause is a mandatory stop 1–4 or 6 goes to the person at once; a stronger model does not resolve it.

The level is only for routing: it is not recorded in the issue checklist nor measured.
