# Agents

The orchestrator and the three subagents of the ticket cycle ([ADR-0093](../adr/0093-agents-and-harness.md)); the cycle itself is in [cycle](../process/cycle.md). These files are the source of truth; `.claude/agents/<name>.md` only points here. The rest of the work is the orchestrator's, with the procedures of [docs/procedures/](../procedures/) and their skills in `.claude/skills/`.

| File | What it is |
|---|---|
| [orchestrator](orchestrator.md) | The main session of a ticket (the coder session): does the work of each step, as the delivery session's subagent (the delivery session talks to the person about the ticket); owns moments, stops, loops, `.work/PROGRESS.md`, waves and briefs; also the product session (refines and designs the UI) and the delivery session (opens and follows the ticket sessions), which never implement ([ADR-0093](../adr/0093-agents-and-harness.md)) |
| [routing](routing.md) | Levels, models, effort and escalation; the only file that names models |
| [test-designer](test-designer.md) | Writes the living-spec diff, failing tests and protected acceptance scenarios before any code |
| [reviewer](reviewer.md) | Reviews the diff against the spec, one pass per launch: `spec`, `security`, `ui` |
| [implementer](implementer.md) | Implements one delegated task with TDD |

## Tools

Every subagent and the orchestrator ([ADR-0058](../adr/0058-agent-and-repo-tooling.md)):

- **Documentation** before using an external API, always for the version installed in the repo (`package.json`, `pnpm-lock.yaml`), in this order:
  1. The vendor's official source or its `llms.txt`.
  2. Context7: `npx ctx7@latest library <name> "<question>"`, then `npx ctx7@latest docs <id> "<question>"`.
  3. Web search.
- **`gh` CLI** for issues, PRs and CI, with the agents' GitHub App token ([GitHub identity](orchestrator.md#github-identity)).
- **Writes files**: the orchestrator (also when it implements a task itself), the implementer and the test designer. The reviewer is read-only; its Bash runs only commands that change nothing: `gh` reads, `git log`, `git diff`, `pnpm check`.
- Never secrets or customer data in a query ([ADR-0043](../adr/0043-public-repo.md)).
