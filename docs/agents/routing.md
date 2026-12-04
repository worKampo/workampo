# Routing

Level of the orchestrator, the three subagents and searches. Why: [ADR-0022](../adr/0022-model-and-effort-by-complexity.md), [ADR-0080](../adr/0080-agent-harness.md). This is the only file that names models: to change a model, edit the tables below and the `model:` and `effort:` lines of the adapters in `.claude/agents/`.

## Levels

| Level | Model today | Claude Code `model` | Effort | Use |
|---|---|---|---|---|
| fast | Haiku 5.5 | `haiku` | `low` | Read-only searches, run `pnpm check` and summarize |
| standard | Sonnet 5.5 | `sonnet` | `medium` | Well-specified task, normal review |
| max | Opus 5.5 | `opus` | `high` | Design decisions, cross-cutting plans, security, debugging after the 2nd failure |

## Always max

Any task that touches auth/session, isolation between companies, migrations, billing or secrets runs at `max`, whatever the default or the `Level` column says.

## Default level

| Who | Default | Raised to `max` when |
|---|---|---|
| orchestrator (main session) and its skills | max | — |
| [test-designer](test-designer.md) | standard | Critical zone ([ADR-0030](../adr/0030-test-designer.md)) |
| [reviewer](reviewer.md), `spec` and `ui` passes | standard | Escalation only |
| [reviewer](reviewer.md), `security` pass | max | — |
| [implementer](implementer.md) | standard | `Level` column says `max` |
| Searches: the tool's own `Explore` agent | fast | Escalation only |

## Per task

- The `Level` column of `.work/tasks.md` overrides the default for a delegated task (except "Always max"). S tickets have no `.work/tasks.md`: default plus "Always max".
- The adapter's `model:` and `effort:` are the default. For another level, pass that model (and effort, when the tool takes it) when launching the subagent.

## Escalation

1. A `failed` or `blocked` result: retry the same brief one level up (fast → standard → max).
2. Still `failed` or `blocked` at `max`: go to the person with stop 5 ([cycle](../process/cycle.md#mandatory-stops)): where it is stuck and what was tried.
3. A `blocked` whose cause is a mandatory stop 1–4 goes to the person at once; a stronger model does not resolve it.

The level is only for routing: it is not recorded in the issue checklist nor measured.
